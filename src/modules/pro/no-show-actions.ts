"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  computeCustomerReliabilityScore,
  computeSmartOverbookingRecommendation,
  HistoricalReservationRecord,
  ReliabilityProfile,
  SmartOverbookingReport,
} from "@/modules/reservations/reliability";

const ToggleSmartOverbookingSchema = z.object({
  restaurantId: z.string().uuid(),
  enabled: z.boolean(),
  maxPercent: z.number().int().min(5).max(10),
});

/**
 * Calcule en une seule requête groupée le GoResto Reliability Score de chaque client
 * (basé sur son numéro E.164 normalisé +213).
 */
export async function batchComputeReliabilityProfiles(
  guestPhones: string[]
): Promise<Record<string, ReliabilityProfile>> {
  const session = await auth();
  if (
    !session?.user?.id ||
    session.user.role === "CUSTOMER"
  ) {
    throw new Error("Accès refusé : privilèges restaurateur requis.");
  }

  const uniqueRawPhones = Array.from(new Set(guestPhones.filter(Boolean))).slice(
    0,
    100
  );
  if (uniqueRawPhones.length === 0) {
    return {};
  }

  let allowedRestaurantIds: string[] | null = null;
  if (session.user.role !== "SUPER_ADMIN") {
    const memberships = await prisma.restaurantMember.findMany({
      where: { userId: session.user.id },
      select: { restaurantId: true },
    });
    allowedRestaurantIds = memberships.map((m) => m.restaurantId);
    if (allowedRestaurantIds.length === 0) {
      return {};
    }
  }

  const normalizedToRaw = new Map<string, Set<string>>();
  const queryPhones = new Set<string>();

  for (const raw of uniqueRawPhones) {
    const norm = normalizeAlgerianPhone(raw);
    queryPhones.add(raw);
    queryPhones.add(norm);
    // Ajouter aussi la variante locale 0... si E.164 +213...
    if (norm.startsWith("+213")) {
      queryPhones.add(`0${norm.slice(4)}`);
    }
    const bucket = normalizedToRaw.get(norm) ?? new Set<string>();
    bucket.add(raw);
    normalizedToRaw.set(norm, bucket);
  }

  const historicalRows = await prisma.reservation.findMany({
    where: {
      ...(allowedRestaurantIds ? { restaurantId: { in: allowedRestaurantIds } } : {}),
      guestPhone: { in: Array.from(queryPhones) },
      status: {
        in: ["COMPLETED", "SEATED", "NO_SHOW", "CANCELLED_BY_CUSTOMER"],
      },
    },
    select: {
      id: true,
      guestPhone: true,
      status: true,
      date: true,
      time: true,
      cancelledAt: true,
      updatedAt: true,
    },
  });

  const historyByNormPhone = new Map<string, HistoricalReservationRecord[]>();
  for (const row of historicalRows) {
    const norm = normalizeAlgerianPhone(row.guestPhone);
    const list = historyByNormPhone.get(norm) ?? [];
    list.push({
      id: row.id,
      status: row.status,
      date: row.date,
      time: row.time,
      cancelledAt: row.cancelledAt,
      updatedAt: row.updatedAt,
    });
    historyByNormPhone.set(norm, list);
  }

  const result: Record<string, ReliabilityProfile> = {};
  for (const raw of uniqueRawPhones) {
    const norm = normalizeAlgerianPhone(raw);
    const history = historyByNormPhone.get(norm) ?? [];
    result[raw] = computeCustomerReliabilityScore(history);
  }

  return result;
}

/**
 * Calcule le rapport d'optimisation de capacité (Smart Overbooking +5% à +10%)
 * sur les 90 derniers jours d'activité du restaurant.
 */
export async function getProNoShowInsights(
  restaurantId: string
): Promise<SmartOverbookingReport> {
  await requireTenantAccess(restaurantId);

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      defaultCapacity: true,
      smartOverbookingMaxPercent: true,
      tables: {
        where: { isActive: true },
        select: { maxCovers: true },
      },
    },
  });

  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const history = await prisma.reservation.findMany({
    where: {
      restaurantId,
      date: { gte: ninetyDaysAgo },
      status: {
        in: ["COMPLETED", "SEATED", "NO_SHOW", "CANCELLED_BY_CUSTOMER"],
      },
    },
    select: {
      time: true,
      status: true,
      covers: true,
      date: true,
      cancelledAt: true,
      updatedAt: true,
      billAmountDZD: true,
    },
  });

  const tablesCapacity = restaurant?.tables.reduce((sum, t) => sum + t.maxCovers, 0) ?? 0;
  const effectiveCapacity =
    tablesCapacity > 0 ? tablesCapacity : (restaurant?.defaultCapacity ?? 40);

  return computeSmartOverbookingRecommendation({
    history,
    capacity: effectiveCapacity,
    maxAllowedPercent: restaurant?.smartOverbookingMaxPercent ?? 10,
  });
}

/**
 * Active ou désactive la Surréservation Sécurisée (Smart Overbooking) pour l'établissement.
 */
export async function toggleSmartOverbookingAction(
  rawInput: z.infer<typeof ToggleSmartOverbookingSchema>
) {
  try {
    const parsed = ToggleSmartOverbookingSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres de surréservation invalides.",
      };
    }

    const { restaurantId, enabled, maxPercent } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_tables");

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        smartOverbookingEnabled: enabled,
        smartOverbookingMaxPercent: maxPercent,
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    revalidatePath("/pro/settings");

    return {
      success: true,
      enabled,
      maxPercent,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de mettre à jour la surréservation sécurisée.",
    };
  }
}
