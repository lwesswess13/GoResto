import prisma from "@/lib/prisma";
import { subDays, startOfDay, endOfDay } from "date-fns";
import { z } from "zod";
import { sendTelegramAdminAlert } from "@/lib/notifications";

export const PromoRecommendationSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  dayLabel: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  suggestedDiscountPercent: z.number().int().min(10).max(50),
  reason: z.string(),
});

export const RestaurantInsightsSchema = z.object({
  restaurantId: z.string().uuid(),
  tonightForecast: z.object({
    confirmedCoversTonight: z.number().int().min(0),
    expectedTotalCovers: z.number().int().min(0),
    rushLevel: z.enum(["FAIBLE", "MODÉRÉ", "ÉLEVÉ"]),
  }),
  quietSlotRecommendations: z.array(PromoRecommendationSchema),
  generatedAt: z.string(),
});

export type RestaurantInsightsDTO = z.infer<typeof RestaurantInsightsSchema>;

const DAYS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

/**
 * Analyse les 60 derniers jours (Réservations + Commandes POS) pour :
 * 1. Prédire l'affluence de ce soir (couverts confirmés + moyenne walk-in du même jour)
 * 2. Recommander des créneaux PromoSlot sur les heures historiquement creuses
 */
export async function computeRestaurantInsights(
  restaurantId: string,
  options?: { sendTelegramBrief?: boolean }
): Promise<RestaurantInsightsDTO> {
  const now = new Date();
  const since = subDays(now, 60);
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const todayDay = now.getDay();

  const [restaurant, historicalReservations, tonightBookings, walkInOrders] =
    await Promise.all([
      prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { name: true, defaultCapacity: true },
      }),
      prisma.reservation.findMany({
        where: {
          restaurantId,
          date: { gte: since, lt: todayStart },
          status: { in: ["CONFIRMED", "SEATED", "COMPLETED"] },
        },
        select: { date: true, time: true, covers: true },
      }),
      prisma.reservation.findMany({
        where: {
          restaurantId,
          date: { gte: todayStart, lte: todayEnd },
          status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
        },
        select: { covers: true, time: true },
      }),
      prisma.tableOrder.findMany({
        where: {
          restaurantId,
          reservationId: null,
          status: "PAID",
          createdAt: { gte: since },
        },
        select: { createdAt: true },
      }),
    ]);

  // 1. Prédiction d'affluence pour ce soir
  const confirmedCoversTonight = tonightBookings.reduce(
    (s, r) => s + r.covers,
    0
  );
  const sameDayWalkIns = walkInOrders.filter(
    (o) => o.createdAt.getDay() === todayDay
  ).length;
  const avgWalkInCovers = Math.round((sameDayWalkIns / 8) * 2); // ~8 occurrences sur 60j * 2 couverts
  const expectedTotalCovers = confirmedCoversTonight + avgWalkInCovers;
  const capacity = restaurant?.defaultCapacity || 40;
  const fillRatio = expectedTotalCovers / Math.max(1, capacity);
  const rushLevel =
    fillRatio >= 0.7 ? "ÉLEVÉ" : fillRatio >= 0.4 ? "MODÉRÉ" : "FAIBLE";

  // 2. Identification des créneaux creux par jour (18:30-20:00 vs 20:00-22:00)
  const coversByDayEarly = new Map<number, number>();
  for (const r of historicalReservations) {
    const day = r.date.getDay();
    const hour = parseInt(r.time.split(":")[0] || "20", 10);
    if (hour >= 18 && hour < 20) {
      coversByDayEarly.set(day, (coversByDayEarly.get(day) ?? 0) + r.covers);
    }
  }

  const sortedDays = [0, 1, 2, 3, 4, 5, 6].sort(
    (a, b) => (coversByDayEarly.get(a) ?? 0) - (coversByDayEarly.get(b) ?? 0)
  );

  const quietSlotRecommendations = sortedDays.slice(0, 2).map((day) => ({
    dayOfWeek: day,
    dayLabel: DAYS_FR[day],
    startTime: "18:30",
    endTime: "20:00",
    suggestedDiscountPercent: 20,
    reason: `Créneau historiquement calme le ${DAYS_FR[day].toLowerCase()} (18h30–20h00) : activez -20% pour lisser le service avant le rush.`,
  }));

  const insights = RestaurantInsightsSchema.parse({
    restaurantId,
    tonightForecast: {
      confirmedCoversTonight,
      expectedTotalCovers,
      rushLevel,
    },
    quietSlotRecommendations,
    generatedAt: now.toISOString(),
  });

  if (options?.sendTelegramBrief && restaurant) {
    await sendTelegramAdminAlert({
      title: `Brief IA ${restaurant.name} — Affluence ${rushLevel}`,
      details: `Prévisions de ce soir : ~${expectedTotalCovers} couverts attendus (${confirmedCoversTonight} déjà réservés).`,
      adminPath: "/pro/promotions",
    });
  }

  return insights;
}
