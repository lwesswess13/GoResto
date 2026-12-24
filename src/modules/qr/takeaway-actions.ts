"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { Prisma } from "@prisma/client";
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

const TakeawayOrderItemSchema = z.object({
  menuItemId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  modifierOptionIds: z.array(z.string().uuid()).optional().default([]),
  quantity: z.number().int().min(1).max(30),
  notes: z.string().max(250).optional(),
});

const SubmitTakeawayOrderSchema = z.object({
  restaurantId: z.string().uuid(),
  customerName: z.string().trim().max(80).optional(),
  customerPhone: z.string().trim().max(25).optional(),
  pickupMode: z.enum(["ASAP", "SLOT"]),
  pickupSlotTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  guestNote: z.string().max(300).optional(),
  clientMutationId: z.string().min(8).max(100).optional(),
  items: z.array(TakeawayOrderItemSchema).min(1, "Votre panier est vide.").max(50),
});

function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, "").trim();
}

function generateFourCharPickupCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const letter = letters[crypto.randomInt(0, letters.length)];
  const digits = String(crypto.randomInt(100, 999));
  return `${letter}${digits}`;
}

function resolvePickupDate(
  mode: "ASAP" | "SLOT",
  prepMinutes: number,
  slotTime?: string
): Date {
  const now = new Date();
  const minPickup = new Date(now.getTime() + prepMinutes * 60_000);

  if (mode === "SLOT" && slotTime) {
    const [hoursStr, minutesStr] = slotTime.split(":");
    const hours = Number(hoursStr);
    const minutes = Number(minutesStr);
    if (
      Number.isInteger(hours) &&
      Number.isInteger(minutes) &&
      hours >= 0 &&
      hours <= 23 &&
      minutes >= 0 &&
      minutes <= 59
    ) {
      const candidate = new Date(now);
      candidate.setHours(hours, minutes, 0, 0);
      if (candidate.getTime() >= now.getTime()) {
        return candidate;
      }
    }
  }

  return minPickup;
}

export async function submitTakeawayOrder(
  rawInput: z.input<typeof SubmitTakeawayOrderSchema>
): Promise<{
  success: boolean;
  orderId?: string;
  pickupCode?: string;
  pickupTime?: string;
  totalAmountDZD?: number;
  error?: string;
}> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return {
        success: false,
        error: "Vous devez être connecté à votre compte pour commander à emporter.",
      };
    }

    const parsed = SubmitTakeawayOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Formulaire invalide.",
      };
    }

    const input = parsed.data;
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, phone: true },
    });

    const resolvedName = (dbUser?.name || input.customerName || "").trim();
    const resolvedPhone = (dbUser?.phone || input.customerPhone || "").trim();

    if (resolvedName.length < 2) {
      return {
        success: false,
        error: "Veuillez renseigner votre nom sur votre profil ou avant de commander.",
      };
    }
    if (resolvedPhone.length < 8) {
      return {
        success: false,
        error:
          "Un numéro de téléphone valide est requis sur votre compte pour commander à emporter.",
      };
    }

    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(
      `takeaway-order:${reqMeta.ipAddress}:${input.restaurantId}`,
      RATE_LIMITS.RESERVATION
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: "Trop de commandes envoyées en peu de temps. Veuillez patienter.",
      };
    }

    const normalizedPhone = normalizePhone(resolvedPhone);
    const trust = await prisma.customerTrust.findUnique({
      where: { phone: normalizedPhone },
      select: { isBlocked: true, noShowCount: true },
    });

    if (trust && (trust.isBlocked || trust.noShowCount >= 2)) {
      return {
        success: false,
        error:
          "Impossible de commander à emporter avec ce numéro suite à des commandes non récupérées. Veuillez appeler le restaurant.",
      };
    }

    if (input.clientMutationId) {
      const existingByMutation = await prisma.tableOrder.findUnique({
        where: { clientMutationId: input.clientMutationId },
        select: {
          id: true,
          pickupCode: true,
          pickupTime: true,
          totalAmountDZD: true,
        },
      });
      if (existingByMutation) {
        return {
          success: true,
          orderId: existingByMutation.id,
          pickupCode: existingByMutation.pickupCode ?? undefined,
          pickupTime: existingByMutation.pickupTime?.toISOString(),
          totalAmountDZD: existingByMutation.totalAmountDZD,
        };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.findUnique({
        where: { id: input.restaurantId },
        select: {
          id: true,
          name: true,
          status: true,
          hasClickAndCollect: true,
          isTakeawayPaused: true,
          defaultPrepTimeMinutes: true,
          hours: true,
          closures: true,
        },
      });

      if (!restaurant || restaurant.status !== "ACTIVE") {
        throw new Error("RESTAURANT_INVALID");
      }

      const openStatus = getRestaurantOpenStatus(
        restaurant.hours,
        restaurant.closures
      );
      if (!openStatus.isOpen) {
        throw new Error(
          openStatus.nextOpenLabel
            ? `RESTAURANT_CLOSED:${openStatus.nextOpenLabel}`
            : "RESTAURANT_CLOSED"
        );
      }

      if (!restaurant.hasClickAndCollect) {
        throw new Error("CLICK_AND_COLLECT_DISABLED");
      }

      if (restaurant.isTakeawayPaused) {
        throw new Error("TAKEAWAY_PAUSED");
      }

      const menuIds = Array.from(new Set(input.items.map((i) => i.menuItemId)));
      const dbMenuItems = await tx.menuItem.findMany({
        where: {
          id: { in: menuIds },
          category: { restaurantId: restaurant.id },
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

      for (const line of input.items) {
        const dbItem = menuMap.get(line.menuItemId);
        if (!dbItem || !dbItem.isAvailable) {
          throw new Error("MENU_ITEM_UNAVAILABLE");
        }

        let variantDelta = 0;
        let variantName: string | null = null;
        let resolvedVariantId: string | null = null;

        if (line.variantId) {
          const foundVar = dbItem.variants.find(
            (v) => v.id === line.variantId && v.isAvailable
          );
          if (!foundVar) throw new Error("VARIANT_UNAVAILABLE");
          variantDelta = foundVar.priceDeltaDZD;
          variantName = foundVar.name;
          resolvedVariantId = foundVar.id;
        }

        const optionMap = new Map<
          string,
          { id: string; name: string; priceDeltaDZD: number }
        >();
        for (const link of dbItem.modifierGroups) {
          for (const opt of link.modifierGroup.options) {
            if (opt.isAvailable) {
              optionMap.set(opt.id, opt);
            }
          }
        }

        const selectedModifiers: {
          optionId: string;
          name: string;
          priceDeltaDZD: number;
        }[] = [];
        for (const optId of line.modifierOptionIds ?? []) {
          const opt = optionMap.get(optId);
          if (opt) {
            selectedModifiers.push({
              optionId: opt.id,
              name: opt.name,
              priceDeltaDZD: opt.priceDeltaDZD,
            });
          }
        }

        const modifiersDelta = selectedModifiers.reduce(
          (sum, m) => sum + m.priceDeltaDZD,
          0
        );
        const unitPriceDZD = computeOrderLineUnitPriceDZD(
          dbItem.priceDZD,
          variantDelta,
          modifiersDelta
        );
        const totalPriceDZD = unitPriceDZD * line.quantity;

        preparedItems.push({
          menuItemId: dbItem.id,
          variantId: resolvedVariantId,
          variantName,
          modifiersJson: selectedModifiers as unknown as Prisma.InputJsonValue,
          station: dbItem.station,
          quantity: line.quantity,
          unitPriceDZD,
          totalPriceDZD,
          notes: line.notes ? sanitizeText(line.notes) : null,
        });
      }

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      let pickupCode = generateFourCharPickupCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const collision = await tx.tableOrder.findFirst({
          where: {
            restaurantId: restaurant.id,
            pickupCode,
            createdAt: { gte: startOfDay },
          },
          select: { id: true },
        });
        if (!collision) break;
        pickupCode = generateFourCharPickupCode();
      }
      const pickupTime = resolvePickupDate(
        input.pickupMode,
        restaurant.defaultPrepTimeMinutes,
        input.pickupSlotTime
      );

      const linesTotalDZD = preparedItems.reduce(
        (sum, p) => sum + p.totalPriceDZD,
        0
      );
      const totals = computeOrderTotals({
        linesTotalDZD,
        discountDZD: 0,
        taxRateBps: 0,
        tipDZD: 0,
      });

      const cleanName = sanitizeText(resolvedName);
      const cleanPhone = sanitizeText(resolvedPhone);
      const cleanNote = input.guestNote ? sanitizeText(input.guestNote) : null;

      const created = await tx.tableOrder.create({
        data: {
          restaurantId: restaurant.id,
          diningTableId: null,
          orderType: "TAKEAWAY",
          source: "QR_GUEST",
          status: "SUBMITTED",
          submittedAt: new Date(),
          pickupTime,
          customerName: cleanName,
          customerPhone: cleanPhone,
          pickupCode,
          guestNote: cleanNote,
          clientMutationId: input.clientMutationId,
          subtotalDZD: totals.subtotalDZD,
          totalAmountDZD: totals.totalAmountDZD,
          items: {
            create: preparedItems,
          },
        },
      });

      await emitRealtimeEvent(
        restaurant.id,
        "TAKEAWAY_ORDER_RECEIVED",
        {
          orderId: created.id,
          pickupCode,
          customerName: cleanName,
          pickupTime: pickupTime.toISOString(),
          itemCount: preparedItems.length,
          totalAmountDZD: created.totalAmountDZD,
        },
        tx
      );

      return {
        orderId: created.id,
        pickupCode,
        pickupTime: pickupTime.toISOString(),
        totalAmountDZD: created.totalAmountDZD,
      };
    });

    revalidatePath("/pro/kds");
    revalidatePath("/pro/pos");

    return {
      success: true,
      ...result,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "RESTAURANT_INVALID") {
      return { success: false, error: "Restaurant introuvable ou inactif." };
    }
    if (msg.startsWith("RESTAURANT_CLOSED")) {
      const nextOpen = msg.split(":")[1];
      return {
        success: false,
        error: nextOpen
          ? `Fermé actuellement — Commandes indisponibles (Prochaine ouverture : ${nextOpen}).`
          : "Fermé actuellement — Commandes indisponibles.",
      };
    }
    if (msg === "CLICK_AND_COLLECT_DISABLED") {
      return {
        success: false,
        error: "Le Click & Collect n'est pas activé pour ce restaurant.",
      };
    }
    if (msg === "TAKEAWAY_PAUSED") {
      return {
        success: false,
        error:
          "Les commandes à emporter sont temporairement en pause. Veuillez réessayer plus tard.",
      };
    }
    if (msg === "MENU_ITEM_UNAVAILABLE" || msg === "VARIANT_UNAVAILABLE") {
      return {
        success: false,
        error: "Un ou plusieurs plats sélectionnés ne sont plus disponibles.",
      };
    }
    return {
      success: false,
      error: "Impossible d'envoyer votre commande à emporter.",
    };
  }
}
