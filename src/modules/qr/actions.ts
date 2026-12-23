"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { Prisma, TableOrderStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta, sanitizeText } from "@/lib/security-guards";
import { emitRealtimeEvent } from "@/lib/realtime";
import { getRestaurantOpenStatus } from "@/lib/restaurant-hours";
import {
  computeOrderLineUnitPriceDZD,
  computeOrderTotals,
} from "@/modules/pos/calculations";

const ACTIVE_ORDER_STATUSES: TableOrderStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "OPEN",
  "IN_PREPARATION",
  "READY",
  "SERVED",
  "BILL_PRINTED",
  "BILLED",
];

const QrOrderItemSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  modifierOptionIds: z.array(z.string().uuid()).optional().default([]),
  quantity: z.number().int().min(1).max(30),
  notes: z.string().max(250).optional(),
});

const SubmitQrOrderSchema = z.object({
  qrToken: z.string().min(6).max(64),
  reservationId: z.string().uuid().optional(),
  sessionPin: z.string().regex(/^\d{4}$/).optional().or(z.literal("")),
  guestNote: z.string().max(300).optional(),
  clientMutationId: z.string().min(8).max(100).optional(),
  items: z.array(QrOrderItemSchema).min(1, "Votre panier est vide.").max(50),
});

function generateShortQrToken(): string {
  return crypto.randomBytes(6).toString("base64url");
}

function generateFourDigitPin(): string {
  return String(crypto.randomInt(1000, 9999));
}

/**
 * Soumission atomique d'une commande client autonome par QR Code :
 * - Zero-login, validation Zod, rate-limit, vérification PIN optionnelle
 * - Recalcul strict des prix côté serveur (jamais de prix client)
 * - Crée le ticket POS ou ajoute une vague au ticket ouvert
 * - Diffuse QR_ORDER_RECEIVED via Realtime vers POS + KDS + Plan 2D
 */
export async function submitQrOrder(
  rawInput: z.input<typeof SubmitQrOrderSchema>
): Promise<{
  success: boolean;
  orderId?: string;
  totalAmountDZD?: number;
  error?: string;
}> {
  try {
    const parsed = SubmitQrOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Panier invalide.",
      };
    }

    const input = parsed.data;
    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(
      `qr-order:${reqMeta.ipAddress}:${input.qrToken}`,
      RATE_LIMITS.RESERVATION
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: "Trop de commandes envoyées en peu de temps. Veuillez patienter.",
      };
    }

    if (input.clientMutationId) {
      const existingByMutation = await prisma.tableOrder.findUnique({
        where: { clientMutationId: input.clientMutationId },
        select: { id: true, totalAmountDZD: true },
      });
      if (existingByMutation) {
        return {
          success: true,
          orderId: existingByMutation.id,
          totalAmountDZD: existingByMutation.totalAmountDZD,
        };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const table = await tx.diningTable.findUnique({
        where: { qrToken: input.qrToken },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              status: true,
              hours: true,
              closures: true,
            },
          },
        },
      });

      if (!table || !table.isActive || table.restaurant.status !== "ACTIVE") {
        throw new Error("TABLE_OR_RESTAURANT_INVALID");
      }

      const openStatus = getRestaurantOpenStatus(
        table.restaurant.hours,
        table.restaurant.closures
      );
      if (!openStatus.isOpen) {
        throw new Error(
          openStatus.nextOpenLabel
            ? `RESTAURANT_CLOSED:${openStatus.nextOpenLabel}`
            : "RESTAURANT_CLOSED"
        );
      }

      if (input.reservationId) {
        const resRecord = await tx.reservation.findUnique({
          where: { id: input.reservationId },
          select: { status: true, restaurantId: true },
        });
        if (
          !resRecord ||
          resRecord.restaurantId !== table.restaurantId ||
          resRecord.status !== "SEATED"
        ) {
          throw new Error("RESERVATION_NOT_SEATED");
        }
      } else {
        const [activeSession, seatedReservation] = await Promise.all([
          tx.tableSession.findFirst({
            where: { tableId: table.id, status: "ACTIVE" },
            select: { id: true },
          }),
          tx.reservation.findFirst({
            where: {
              restaurantId: table.restaurantId,
              status: "SEATED",
              OR: [
                { tableId: table.id },
                { assignedTables: { some: { tableId: table.id } } },
              ],
            },
            select: { id: true },
          }),
        ]);
        const isTableSeated =
          table.liveStatus === "OCCUPIED" ||
          Boolean(activeSession) ||
          Boolean(seatedReservation);
        if (!isTableSeated) {
          throw new Error("RESERVATION_NOT_SEATED");
        }
      }

      if (table.activeSessionPin && table.activeSessionPin !== input.sessionPin) {
        throw new Error("INVALID_SESSION_PIN");
      }

      const menuIds = Array.from(new Set(input.items.map((i) => i.menuItemId)));
      const dbMenuItems = await tx.menuItem.findMany({
        where: {
          id: { in: menuIds },
          category: { restaurantId: table.restaurantId },
        },
        include: {
          variants: true,
          modifierGroups: {
            include: {
              modifierGroup: {
                include: { options: true },
              },
            },
          },
        },
      });

      const menuMap = new Map(dbMenuItems.map((m) => [m.id, m]));
      const preparedItems: {
        menuItemId: string;
        variantId: string | null;
        variantName: string | null;
        modifiersJson: Prisma.InputJsonValue;
        station: (typeof dbMenuItems)[number]["station"];
        quantity: number;
        unitPriceDZD: number;
        totalPriceDZD: number;
        notes: string | null;
      }[] = [];

      let addedTotalDZD = 0;

      for (const item of input.items) {
        const dbItem = menuMap.get(item.menuItemId);
        if (!dbItem) throw new Error("MENU_ITEM_NOT_FOUND");
        if (!dbItem.isAvailable) {
          throw new Error(`OUT_OF_STOCK:${dbItem.nameFr}`);
        }

        const variant = item.variantId
          ? dbItem.variants.find((v) => v.id === item.variantId && v.isAvailable)
          : undefined;
        const variantDelta = variant ? variant.priceDeltaDZD : 0;

        const allOptions = dbItem.modifierGroups.flatMap(
          (mg) => mg.modifierGroup.options
        );
        const optionMap = new Map(allOptions.map((o) => [o.id, o]));
        const selectedMods = item.modifierOptionIds
          .map((id) => optionMap.get(id))
          .filter((o): o is NonNullable<typeof o> => Boolean(o && o.isAvailable));

        const modifiersDelta = selectedMods.reduce(
          (sum, mod) => sum + mod.priceDeltaDZD,
          0
        );

        const unitPriceDZD = computeOrderLineUnitPriceDZD(
          dbItem.priceDZD,
          variantDelta,
          modifiersDelta
        );
        const totalPriceDZD = unitPriceDZD * item.quantity;
        addedTotalDZD += totalPriceDZD;

        preparedItems.push({
          menuItemId: dbItem.id,
          variantId: variant?.id ?? null,
          variantName: variant?.name ?? null,
          modifiersJson: selectedMods.map((m) => ({
            id: m.id,
            name: m.name,
            priceDeltaDZD: m.priceDeltaDZD,
          })) as unknown as Prisma.InputJsonValue,
          station: dbItem.station,
          quantity: item.quantity,
          unitPriceDZD,
          totalPriceDZD,
          notes: item.notes ? sanitizeText(item.notes, 250) || null : null,
        });
      }

      const activeOrder = await tx.tableOrder.findFirst({
        where: {
          restaurantId: table.restaurantId,
          diningTableId: table.id,
          status: { in: ACTIVE_ORDER_STATUSES },
        },
      });

      const cleanGuestNote = input.guestNote
        ? sanitizeText(input.guestNote, 300) || null
        : null;

      let orderId: string;
      let totalAmountDZD: number;

      if (activeOrder) {
        const newSubtotal = activeOrder.subtotalDZD + addedTotalDZD;
        const totals = computeOrderTotals({
          linesTotalDZD: newSubtotal,
          discountDZD: activeOrder.discountDZD,
          taxRateBps: activeOrder.taxRateBps,
          tipDZD: activeOrder.tipDZD,
        });

        await tx.orderItem.createMany({
          data: preparedItems.map((pi) => ({
            orderId: activeOrder.id,
            menuItemId: pi.menuItemId,
            variantId: pi.variantId,
            variantName: pi.variantName,
            modifiersJson: pi.modifiersJson,
            station: pi.station,
            quantity: pi.quantity,
            unitPriceDZD: pi.unitPriceDZD,
            totalPriceDZD: pi.totalPriceDZD,
            status: "QUEUED",
            notes: pi.notes,
          })),
        });

        const updated = await tx.tableOrder.update({
          where: { id: activeOrder.id },
          data: {
            subtotalDZD: totals.subtotalDZD,
            taxAmountDZD: totals.taxAmountDZD,
            totalAmountDZD: totals.totalAmountDZD,
            status: "IN_PREPARATION",
            submittedAt: activeOrder.submittedAt ?? new Date(),
            guestNote: cleanGuestNote ?? activeOrder.guestNote,
          },
        });

        orderId = updated.id;
        totalAmountDZD = updated.totalAmountDZD;
      } else {
        const totals = computeOrderTotals({
          linesTotalDZD: addedTotalDZD,
          discountDZD: 0,
          taxRateBps: 0,
          tipDZD: 0,
        });

        const createdOrder = await tx.tableOrder.create({
          data: {
            restaurantId: table.restaurantId,
            diningTableId: table.id,
            orderType: "DINE_IN",
            source: "QR_GUEST",
            status: "IN_PREPARATION",
            guestNote: cleanGuestNote,
            clientMutationId: input.clientMutationId ?? null,
            subtotalDZD: totals.subtotalDZD,
            discountDZD: totals.discountDZD,
            taxRateBps: 0,
            taxAmountDZD: totals.taxAmountDZD,
            tipDZD: 0,
            totalAmountDZD: totals.totalAmountDZD,
            submittedAt: new Date(),
          },
        });

        await tx.orderItem.createMany({
          data: preparedItems.map((pi) => ({
            orderId: createdOrder.id,
            menuItemId: pi.menuItemId,
            variantId: pi.variantId,
            variantName: pi.variantName,
            modifiersJson: pi.modifiersJson,
            station: pi.station,
            quantity: pi.quantity,
            unitPriceDZD: pi.unitPriceDZD,
            totalPriceDZD: pi.totalPriceDZD,
            status: "QUEUED",
            notes: pi.notes,
          })),
        });

        await tx.diningTable.update({
          where: { id: table.id },
          data: { liveStatus: "OCCUPIED" },
        });

        orderId = createdOrder.id;
        totalAmountDZD = createdOrder.totalAmountDZD;
      }

      const itemCount = preparedItems.reduce((s, i) => s + i.quantity, 0);

      await emitRealtimeEvent(
        table.restaurantId,
        "QR_ORDER_RECEIVED",
        {
          orderId,
          tableId: table.id,
          tableName: table.name,
          itemCount,
          addedTotalDZD,
          guestNote: cleanGuestNote,
        },
        tx
      );

      return { orderId, totalAmountDZD };
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");

    return {
      success: true,
      orderId: result.orderId,
      totalAmountDZD: result.totalAmountDZD,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVALID_SESSION_PIN") {
        return {
          success: false,
          error: "Code PIN de table incorrect. Demandez le code à 4 chiffres au serveur.",
        };
      }
      if (error.message.startsWith("OUT_OF_STOCK:")) {
        const dish = error.message.split(":")[1];
        return {
          success: false,
          error: `Désolé, "${dish}" vient de passer en rupture de stock.`,
        };
      }
      if (error.message === "TABLE_OR_RESTAURANT_INVALID") {
        return { success: false, error: "QR code de table invalide ou expiré." };
      }
      if (error.message.startsWith("RESTAURANT_CLOSED")) {
        const nextOpen = error.message.split(":")[1];
        return {
          success: false,
          error: nextOpen
            ? `Fermé actuellement — Commandes indisponibles (Prochaine ouverture : ${nextOpen}).`
            : "Fermé actuellement — Commandes indisponibles.",
        };
      }
      if (error.message === "RESERVATION_NOT_SEATED") {
        return {
          success: false,
          error:
            "Vous ne pouvez commander qu'une fois installé à table par le restaurant.",
        };
      }
    }
    console.error("Erreur submitQrOrder:", error);
    return { success: false, error: "Impossible d'envoyer la commande en cuisine." };
  }
}

export async function callWaiter(
  qrToken: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(`waiter:${reqMeta.ipAddress}:${qrToken}`, {
      limit: 5,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return { success: false, error: "Appel déjà envoyé au serveur." };
    }

    const table = await prisma.diningTable.findUnique({
      where: { qrToken },
      select: { id: true, name: true, restaurantId: true, isActive: true },
    });
    if (!table || !table.isActive) {
      return { success: false, error: "Table introuvable." };
    }

    await emitRealtimeEvent(table.restaurantId, "WAITER_CALLED", {
      tableId: table.id,
      tableName: table.name,
    });

    return { success: true };
  } catch (error) {
    console.error("Erreur callWaiter:", error);
    return { success: false, error: "Impossible d'appeler le serveur." };
  }
}

export async function requestBill(
  qrToken: string,
  paymentPreference: "CASH" | "CARD" = "CASH"
): Promise<{ success: boolean; error?: string }> {
  try {
    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(`bill:${reqMeta.ipAddress}:${qrToken}`, {
      limit: 5,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return { success: false, error: "Demande d'addition déjà transmise." };
    }

    const table = await prisma.diningTable.findUnique({
      where: { qrToken },
      select: { id: true, name: true, restaurantId: true, isActive: true },
    });
    if (!table || !table.isActive) {
      return { success: false, error: "Table introuvable." };
    }

    await emitRealtimeEvent(table.restaurantId, "BILL_REQUESTED", {
      tableId: table.id,
      tableName: table.name,
      paymentPreference,
    });

    return { success: true };
  } catch (error) {
    console.error("Erreur requestBill:", error);
    return { success: false, error: "Impossible de demander l'addition." };
  }
}

export async function regenerateTableQrTokenAction(
  restaurantId: string,
  tableId: string
): Promise<{ success: boolean; qrToken?: string; error?: string }> {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");
    const newToken = generateShortQrToken();

    await prisma.diningTable.updateMany({
      where: { id: tableId, restaurantId },
      data: { qrToken: newToken },
    });

    revalidatePath("/dashboard/tables/qr-codes");
    revalidatePath("/pro/tables");
    return { success: true, qrToken: newToken };
  } catch (error) {
    console.error("Erreur regenerateTableQrTokenAction:", error);
    return { success: false, error: "Impossible de régénérer le QR code." };
  }
}

export async function generateMissingQrTokensAction(
  restaurantId: string
): Promise<{ success: boolean; updatedCount?: number; error?: string }> {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");

    const tablesWithoutToken = await prisma.diningTable.findMany({
      where: { restaurantId, qrToken: null },
      select: { id: true },
    });

    for (const t of tablesWithoutToken) {
      await prisma.diningTable.update({
        where: { id: t.id },
        data: { qrToken: generateShortQrToken() },
      });
    }

    revalidatePath("/dashboard/tables/qr-codes");
    revalidatePath("/pro/tables");
    return { success: true, updatedCount: tablesWithoutToken.length };
  } catch (error) {
    console.error("Erreur generateMissingQrTokensAction:", error);
    return { success: false, error: "Impossible de générer les QR codes." };
  }
}

export async function toggleTableSessionPinAction(
  restaurantId: string,
  tableId: string,
  enablePin: boolean
): Promise<{ success: boolean; pin?: string | null; error?: string }> {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");
    const pin = enablePin ? generateFourDigitPin() : null;

    await prisma.diningTable.updateMany({
      where: { id: tableId, restaurantId },
      data: { activeSessionPin: pin },
    });

    revalidatePath("/dashboard/tables/qr-codes");
    revalidatePath("/pro");
    return { success: true, pin };
  } catch (error) {
    console.error("Erreur toggleTableSessionPinAction:", error);
    return { success: false, error: "Impossible de modifier le code PIN de la table." };
  }
}
