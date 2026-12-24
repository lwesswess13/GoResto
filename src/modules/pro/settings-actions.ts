"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { emitRealtimeEvent } from "@/lib/realtime";
import { revalidatePath } from "next/cache";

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

    const warnMin = Math.max(1, Math.min(120, Number(formData.kdsWarnMinutes) || 10));
    const urgentMin = Math.max(warnMin + 1, Math.min(180, Number(formData.kdsUrgentMinutes) || 18));

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        address: formData.address.trim(),
        defaultCapacity: Number(formData.defaultCapacity),
        minNoticeMinutes: Number(formData.minNoticeMinutes),
        avgMealMinutes: Number(formData.avgMealMinutes),
        isAutoConfirm: formData.isAutoConfirm,
        requirePaymentType: Boolean(formData.requirePaymentType),
        kdsWarnMinutes: warnMin,
        kdsUrgentMinutes: urgentMin,
        hasClickAndCollect: Boolean(formData.hasClickAndCollect),
        defaultPrepTimeMinutes: Math.max(5, Math.min(180, Number(formData.defaultPrepTimeMinutes) || 20)),
        requirePickupConfirmation: Boolean(formData.requirePickupConfirmation),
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
