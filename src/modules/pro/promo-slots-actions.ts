"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { Prisma, PromoScope } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { timeToMinutes } from "@/modules/reservations/availability";

const TimeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Format d'heure invalide (HH:mm).");

const CreatePromoSlotSchema = z
  .object({
    restaurantId: z.string().uuid(),
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: TimeStringSchema,
    endTime: TimeStringSchema,
    discountPercent: z.number().int().min(5).max(70),
    maxCovers: z.number().int().min(1).max(500),
    appliesTo: z.enum(["ALL_MENU", "FOOD_ONLY", "SELECTED_ITEMS"]).default("ALL_MENU"),
    selectedItemIds: z.array(z.string().uuid()).optional().default([]),
    label: z.string().trim().max(80).optional(),
  })
  .refine((d) => timeToMinutes(d.startTime) < timeToMinutes(d.endTime), {
    message: "L'heure de début doit être antérieure à l'heure de fin.",
    path: ["endTime"],
  });

const TogglePromoSlotSchema = z.object({
  restaurantId: z.string().uuid(),
  promoSlotId: z.string().uuid(),
  isActive: z.boolean(),
});

const DeletePromoSlotSchema = z.object({
  restaurantId: z.string().uuid(),
  promoSlotId: z.string().uuid(),
});

export async function createPromoSlotAction(
  rawInput: z.input<typeof CreatePromoSlotSchema>
): Promise<{ success: boolean; promoSlotId?: string; error?: string }> {
  try {
    const parsed = CreatePromoSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres du créneau promo invalides.",
      };
    }

    const input = parsed.data;
    await requireTenantAccess(input.restaurantId, "manage_menu");

    const created = await prisma.promoSlot.create({
      data: {
        restaurantId: input.restaurantId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        discountPercent: input.discountPercent,
        maxCovers: input.maxCovers,
        appliesTo: input.appliesTo as PromoScope,
        selectedItemIds: input.appliesTo === "SELECTED_ITEMS" ? input.selectedItemIds : [],
        label: input.label || null,
        isActive: true,
      },
    });

    revalidatePath("/pro/promotions");
    revalidatePath("/restaurants");
    revalidatePath(`/restaurant/[slug]`, "page");

    return { success: true, promoSlotId: created.id };
  } catch (error) {
    console.error("Erreur createPromoSlotAction:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de créer le créneau promotionnel.",
    };
  }
}

export async function togglePromoSlotAction(
  rawInput: z.input<typeof TogglePromoSlotSchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = TogglePromoSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides." };
    }
    const { restaurantId, promoSlotId, isActive } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_menu");

    await prisma.promoSlot.updateMany({
      where: { id: promoSlotId, restaurantId },
      data: { isActive },
    });

    revalidatePath("/pro/promotions");
    revalidatePath("/restaurants");
    return { success: true };
  } catch (error) {
    console.error("Erreur togglePromoSlotAction:", error);
    return { success: false, error: "Erreur lors de la mise à jour du créneau promo." };
  }
}

export async function deletePromoSlotAction(
  rawInput: z.input<typeof DeletePromoSlotSchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = DeletePromoSlotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Paramètres invalides." };
    }
    const { restaurantId, promoSlotId } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_menu");

    await prisma.promoSlot.deleteMany({
      where: { id: promoSlotId, restaurantId },
    });

    revalidatePath("/pro/promotions");
    revalidatePath("/restaurants");
    return { success: true };
  } catch (error) {
    console.error("Erreur deletePromoSlotAction:", error);
    return { success: false, error: "Erreur lors de la suppression du créneau promo." };
  }
}

/**
 * Vérifie et consomme un créneau PromoSlot de façon atomique (anti-overbooking) dans une transaction Prisma.
 */
export async function consumePromoSlotTx(
  tx: Prisma.TransactionClient,
  params: {
    promoSlotId: string;
    restaurantId: string;
    date: Date;
    time: string;
    covers: number;
  }
): Promise<{ promoSlotId: string; discountPercent: number }> {
  const slot = await tx.promoSlot.findUnique({
    where: { id: params.promoSlotId },
  });

  if (!slot || slot.restaurantId !== params.restaurantId || !slot.isActive) {
    throw new Error("PROMO_SLOT_UNAVAILABLE");
  }

  const bookingDay = params.date.getDay();
  if (slot.dayOfWeek !== bookingDay) {
    throw new Error("PROMO_SLOT_DAY_MISMATCH");
  }

  const reqMin = timeToMinutes(params.time);
  const startMin = timeToMinutes(slot.startTime);
  const endMin = timeToMinutes(slot.endTime);
  if (reqMin < startMin || reqMin > endMin) {
    throw new Error("PROMO_SLOT_TIME_MISMATCH");
  }

  // Garde atomique anti-overbooking sur currentCovers
  const updatedCount = await tx.promoSlot.updateMany({
    where: {
      id: slot.id,
      isActive: true,
      currentCovers: {
        lte: slot.maxCovers - params.covers,
      },
    },
    data: {
      currentCovers: { increment: params.covers },
    },
  });

  if (updatedCount.count === 0) {
    throw new Error("PROMO_SLOT_FULL");
  }

  return {
    promoSlotId: slot.id,
    discountPercent: slot.discountPercent,
  };
}

/**
 * Libère les couverts d'un PromoSlot lors d'une annulation.
 */
export async function releasePromoSlotCoversTx(
  tx: Prisma.TransactionClient,
  promoSlotId: string,
  covers: number
) {
  const slot = await tx.promoSlot.findUnique({
    where: { id: promoSlotId },
    select: { id: true, currentCovers: true },
  });
  if (!slot) return;

  await tx.promoSlot.update({
    where: { id: slot.id },
    data: {
      currentCovers: Math.max(0, slot.currentCovers - covers),
    },
  });
}

/**
 * Liste les créneaux promo actifs pour un restaurant et un jour donné (côté B2C / Embed).
 */
export async function getActivePromoSlotsForDay(
  restaurantId: string,
  dayOfWeek: number
) {
  return prisma.promoSlot.findMany({
    where: {
      restaurantId,
      dayOfWeek,
      isActive: true,
    },
    orderBy: [{ discountPercent: "desc" }, { startTime: "asc" }],
  });
}
