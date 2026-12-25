"use server";

import prisma from "@/lib/prisma";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { isValidAlgerianPhone, normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { emitRealtimeEvent } from "@/lib/realtime";
import { OrderItemInputSchema } from "@/modules/pos/schemas";
import { computeOrderTotals } from "@/modules/pos/calculations";
import { loadPricingContext, priceOrderLine } from "@/modules/pos/pricing";
import { formatTicketCode } from "@/lib/ticket";
import { Prisma } from "@prisma/client";
import { signHmacPayload, verifyHmacSignature } from "@/lib/security-guards";

// ---------------------------------------------------------------------------
// LISTE D'ATTENTE VIRTUELLE (public, via QR code sur la vitrine)
// ---------------------------------------------------------------------------

const JoinWaitlistSchema = z.object({
  restaurantId: z.string().uuid(),
  guestName: z.string().trim().min(2, "Nom trop court.").max(60),
  guestPhone: z.string().trim().min(9).max(20),
  partySize: z.number().int().min(1).max(30),
  note: z.string().trim().max(200).optional(),
});

export async function joinWaitlistAction(
  rawInput: z.infer<typeof JoinWaitlistSchema>
): Promise<{ success: boolean; entryId?: string; cancelToken?: string; error?: string }> {
  const parsed = JoinWaitlistSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  }
  const input = parsed.data;

  if (!isValidAlgerianPhone(input.guestPhone)) {
    return { success: false, error: "Numéro de téléphone algérien invalide." };
  }
  const phone = normalizeAlgerianPhone(input.guestPhone);

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: input.restaurantId },
    select: { status: true, waitlistEnabled: true },
  });
  if (!restaurant || restaurant.status !== "ACTIVE" || !restaurant.waitlistEnabled) {
    return { success: false, error: "La liste d'attente n'est pas ouverte pour ce restaurant." };
  }

  // Anti-doublon : un même numéro ne peut avoir qu'une place active
  const existing = await prisma.waitlistEntry.findFirst({
    where: {
      restaurantId: input.restaurantId,
      guestPhone: phone,
      status: { in: ["WAITING", "NOTIFIED"] },
    },
  });
  if (existing) {
    return {
      success: true,
      entryId: existing.id,
      cancelToken: signHmacPayload(`waitlist:${input.restaurantId}:${existing.id}`),
    };
  }

  // Garde-fou anti-spam : 60 groupes actifs maximum par restaurant
  const activeCount = await prisma.waitlistEntry.count({
    where: { restaurantId: input.restaurantId, status: { in: ["WAITING", "NOTIFIED"] } },
  });
  if (activeCount >= 60) {
    return { success: false, error: "La liste d'attente est complète pour le moment." };
  }

  const entry = await prisma.waitlistEntry.create({
    data: {
      restaurantId: input.restaurantId,
      guestName: input.guestName,
      guestPhone: phone,
      partySize: input.partySize,
      note: input.note || null,
    },
  });

  await emitRealtimeEvent(input.restaurantId, "WAITER_CALLED", {
    source: "WAITLIST",
    note: `Nouveau groupe en liste d'attente : ${input.guestName} (${input.partySize} pers.)`,
  });

  revalidatePath("/pro/waitlist");
  return {
    success: true,
    entryId: entry.id,
    cancelToken: signHmacPayload(`waitlist:${input.restaurantId}:${entry.id}`),
  };
}

export async function cancelMyWaitlistEntryAction(
  restaurantId: string,
  entryId: string,
  cancelToken: string
): Promise<{ success: boolean }> {
  const ids = z
    .object({
      r: z.string().uuid(),
      e: z.string().uuid(),
      t: z.string().min(10),
    })
    .safeParse({
      r: restaurantId,
      e: entryId,
      t: cancelToken,
    });
  if (!ids.success) return { success: false };

  if (!verifyHmacSignature(`waitlist:${restaurantId}:${entryId}`, cancelToken)) {
    return { success: false };
  }

  await prisma.waitlistEntry.updateMany({
    where: { id: entryId, restaurantId, status: { in: ["WAITING", "NOTIFIED"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  revalidatePath("/pro/waitlist");
  return { success: true };
}

// ---------------------------------------------------------------------------
// BORNE DE COMMANDE (kiosque fast-food) — protégée par jeton d'appareil
// ---------------------------------------------------------------------------

const KioskOrderSchema = z.object({
  restaurantId: z.string().uuid(),
  kioskToken: z.string().min(16).max(80),
  customerName: z.string().trim().min(1).max(40),
  orderType: z.enum(["TAKEAWAY", "DINE_IN"]).default("TAKEAWAY"),
  items: z.array(OrderItemInputSchema).min(1).max(40),
});

export async function submitKioskOrderAction(
  rawInput: z.infer<typeof KioskOrderSchema>
): Promise<{
  success: boolean;
  data?: { orderId: string; ticketCode: string; totalAmountDZD: number };
  error?: string;
}> {
  const parsed = KioskOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Commande invalide." };
  }
  const input = parsed.data;

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: input.restaurantId },
    select: { status: true, kioskEnabled: true, kioskToken: true },
  });
  if (
    !restaurant ||
    restaurant.status !== "ACTIVE" ||
    !restaurant.kioskEnabled ||
    !restaurant.kioskToken ||
    restaurant.kioskToken !== input.kioskToken
  ) {
    return { success: false, error: "Borne non autorisée. Demandez au responsable de la réactiver." };
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const ctx = await loadPricingContext(
        tx,
        input.restaurantId,
        input.items.map((i) => i.menuItemId)
      );

      const lines = input.items.map((item) => {
        const priced = priceOrderLine(ctx, item);
        return { item, ...priced };
      });

      const linesTotalDZD = lines.reduce((s, l) => s + l.unitPriceDZD * l.item.quantity, 0);
      const totals = computeOrderTotals({
        linesTotalDZD,
        discountDZD: 0,
        taxRateBps: 0,
        tipDZD: 0,
      });

      const created = await tx.tableOrder.create({
        data: {
          restaurantId: input.restaurantId,
          orderType: input.orderType,
          status: "IN_PREPARATION",
          note: `Borne • ${input.customerName}`,
          subtotalDZD: totals.subtotalDZD,
          totalAmountDZD: totals.totalAmountDZD,
          submittedAt: new Date(),
          items: {
            create: lines.map((l) => ({
              menuItemId: l.dbItem.id,
              variantId: l.variant?.id ?? null,
              variantName: l.variant?.name ?? null,
              modifiersJson: l.modifiers as unknown as Prisma.InputJsonValue,
              station: l.dbItem.station,
              quantity: l.item.quantity,
              unitPriceDZD: l.unitPriceDZD,
              totalPriceDZD: l.unitPriceDZD * l.item.quantity,
              status: "QUEUED",
              notes: l.item.notes?.trim() || null,
            })),
          },
        },
      });

      await emitRealtimeEvent(
        input.restaurantId,
        "ORDER_SUBMITTED",
        {
          orderId: created.id,
          tableId: null,
          orderType: input.orderType,
          totalAmountDZD: created.totalAmountDZD,
          source: "KIOSK",
          ticketCode: formatTicketCode(created.id),
        },
        tx
      );

      return created;
    });

    revalidatePath("/pro/kds");
    revalidatePath("/pro/pos");
    return {
      success: true,
      data: {
        orderId: order.id,
        ticketCode: formatTicketCode(order.id),
        totalAmountDZD: order.totalAmountDZD,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Impossible d'envoyer la commande.",
    };
  }
}
