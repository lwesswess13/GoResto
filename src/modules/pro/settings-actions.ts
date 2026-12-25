"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { emitRealtimeEvent } from "@/lib/realtime";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const UpdateRestaurantSettingsSchema = z.object({
  restaurantId: z.string().uuid("ID restaurant invalide."),
  name: z.string().trim().min(2, "Nom trop court.").max(120),
  phone: z.string().trim().min(8, "Téléphone invalide.").max(25),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Email invalide."),
  address: z.string().trim().min(3, "Adresse requise.").max(300),
  defaultCapacity: z.coerce.number().int().min(5, "Capacité min 5.").max(1000, "Capacité max 1000."),
  minNoticeMinutes: z.coerce.number().int().min(0).max(10080),
  avgMealMinutes: z.coerce.number().int().min(15).max(360),
  isAutoConfirm: z.boolean(),
  requirePaymentType: z.boolean(),
  kdsWarnMinutes: z.coerce.number().int().min(1).max(120),
  kdsUrgentMinutes: z.coerce.number().int().min(2).max(180),
  hasClickAndCollect: z.boolean(),
  defaultPrepTimeMinutes: z.coerce.number().int().min(5).max(180),
  requirePickupConfirmation: z.boolean(),
});

export type SettingsResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function updateRestaurantSettings(
  restaurantId: string,
  formData: {
    name: string;
    phone: string;
    email: string;
    address: string;
    defaultCapacity: number;
    minNoticeMinutes: number;
    avgMealMinutes: number;
    isAutoConfirm: boolean;
    requirePaymentType: boolean;
    kdsWarnMinutes: number;
    kdsUrgentMinutes: number;
    hasClickAndCollect: boolean;
    defaultPrepTimeMinutes: number;
    requirePickupConfirmation: boolean;
  }
): Promise<SettingsResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    // Contrôle serveur strict : seul le OWNER peut modifier les paramètres
    const member = await prisma.restaurantMember.findFirst({
      where: {
        restaurantId,
        userId: session.user.id,
      },
    });

    if (!member || member.role !== "OWNER") {
      return {
        success: false,
        error: "Accès refusé : seul le propriétaire de l'établissement peut modifier ces paramètres.",
      };
    }

    const parsed = UpdateRestaurantSettingsSchema.safeParse({
      restaurantId,
      ...formData,
    });
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres invalides.",
      };
    }

    const v = parsed.data;
    const warnMin = v.kdsWarnMinutes;
    const urgentMin = Math.max(warnMin + 1, Math.min(180, v.kdsUrgentMinutes));

    await prisma.restaurant.update({
      where: { id: v.restaurantId },
      data: {
        name: v.name,
        phone: v.phone,
        email: v.email || null,
        address: v.address,
        defaultCapacity: v.defaultCapacity,
        minNoticeMinutes: v.minNoticeMinutes,
        avgMealMinutes: v.avgMealMinutes,
        isAutoConfirm: v.isAutoConfirm,
        requirePaymentType: v.requirePaymentType,
        kdsWarnMinutes: warnMin,
        kdsUrgentMinutes: urgentMin,
        hasClickAndCollect: v.hasClickAndCollect,
        defaultPrepTimeMinutes: v.defaultPrepTimeMinutes,
        requirePickupConfirmation: v.requirePickupConfirmation,
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/settings");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/finances");
    revalidatePath(`/restaurant/[slug]`, "page");

    return {
      success: true,
      message: "Paramètres de l'établissement enregistrés avec succès.",
    };
  } catch (error) {
    console.error("Erreur updateRestaurantSettings:", error);
    return {
      success: false,
      error: "Une erreur est survenue lors de la sauvegarde.",
    };
  }
}

export async function toggleClickAndCollectEnabled(
  restaurantId: string
): Promise<{ success: boolean; hasClickAndCollect?: boolean; error?: string }> {
  try {
    try {
      await requireTenantAccess(restaurantId, "operate_pos");
    } catch {
      await requireTenantAccess(restaurantId, "operate_kds");
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true, hasClickAndCollect: true },
    });

    if (!restaurant) {
      return { success: false, error: "Établissement introuvable." };
    }

    const nextEnabled = !restaurant.hasClickAndCollect;

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        hasClickAndCollect: nextEnabled,
        ...(nextEnabled ? {} : { isTakeawayPaused: false }),
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/settings");
    revalidatePath(`/restaurant/[slug]`, "page");

    return { success: true, hasClickAndCollect: nextEnabled };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de modifier l'activation Click & Collect.",
    };
  }
}

export async function toggleTakeawayPause(
  restaurantId: string
): Promise<{ success: boolean; isTakeawayPaused?: boolean; error?: string }> {
  try {
    try {
      await requireTenantAccess(restaurantId, "operate_pos");
    } catch {
      await requireTenantAccess(restaurantId, "operate_kds");
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true, isTakeawayPaused: true, hasClickAndCollect: true },
    });

    if (!restaurant) {
      return { success: false, error: "Établissement introuvable." };
    }

    const nextPaused = !restaurant.isTakeawayPaused;

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: { isTakeawayPaused: nextPaused },
    });

    await emitRealtimeEvent(restaurantId, "RESTAURANT_TAKEAWAY_PAUSED", {
      isTakeawayPaused: nextPaused,
    });

    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/settings");
    revalidatePath(`/restaurant/[slug]`, "page");

    return { success: true, isTakeawayPaused: nextPaused };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de modifier le statut À emporter.",
    };
  }
}
