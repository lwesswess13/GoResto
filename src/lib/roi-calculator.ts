import prisma from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import {
  computeChannelRevenueBreakdown,
  type ChannelRevenueBreakdown,
} from "@/lib/revenue-analytics";

export interface RestaurantRoiReport {
  restaurantId: string;
  fromIso: string;
  toIso: string;
  onlineBookingsRevenueDzd: number;
  onlineBookingsCovers: number;
  promoSlotsRevenueDzd: number;
  promoSlotsTablesCount: number;
  qrUpsellRevenueDzd: number;
  qrUpsellItemsCount: number;
  estimatedSavedNoShowsDzd: number;
  monitoredCompletedCount: number;
  averageTicketDzd: number;
  avoidedNoShowRatePercent: number;
  totalMeasuredRevenueDzd: number;
  totalWithSavingsDzd: number;
  monthlySubscriptionDzd: number;
  roiMultiplier: number;
  channelBreakdown: Omit<ChannelRevenueBreakdown, "detailedOrders">;
}

const DEFAULT_MONTHLY_SUBSCRIPTION_DZD = 20_000;
const AVOIDED_NOSHOW_RATE = 0.12; // 12% estimation prudente sur réservations surveillées

async function computeRestaurantRoiUncached(
  restaurantId: string,
  fromIso: string,
  toIso: string
): Promise<RestaurantRoiReport> {
  const from = new Date(fromIso);
  const to = new Date(toIso);

  const [
    onlineNoPromoOrders,
    onlineCoversAgg,
    promoOrdersAgg,
    qrItemsAgg,
    allPaidOrdersAgg,
    monitoredCompletedCount,
    channelFull,
  ] = await Promise.all([
    // 1. CA Réservations en ligne (hors PromoSlot pour éviter double-comptage)
    prisma.tableOrder.aggregate({
      where: {
        restaurantId,
        status: "PAID",
        promoSlotId: null,
        createdAt: { gte: from, lte: to },
        reservation: {
          type: "ONLINE",
        },
      },
      _sum: { totalAmountDZD: true },
    }),
    prisma.reservation.aggregate({
      where: {
        restaurantId,
        type: "ONLINE",
        status: "COMPLETED",
        completedAt: { gte: from, lte: to },
      },
      _sum: { covers: true },
    }),
    // 2. CA Heures Creuses (PromoSlot)
    prisma.tableOrder.aggregate({
      where: {
        restaurantId,
        status: { in: ["PAID", "COMPLETED"] },
        isNoShow: false,
        promoSlotId: { not: null },
        createdAt: { gte: from, lte: to },
      },
      _sum: { totalAmountDZD: true },
      _count: { id: true },
    }),
    // 3. Commandes & Upselling QR / Click & Collect
    prisma.orderItem.aggregate({
      where: {
        order: {
          restaurantId,
          status: { in: ["PAID", "COMPLETED"] },
          isNoShow: false,
          source: "QR_GUEST",
          createdAt: { gte: from, lte: to },
        },
      },
      _sum: { totalPriceDZD: true, quantity: true },
    }),
    // Ticket moyen réel du restaurant sur la période (DINE_IN + TAKEAWAY)
    prisma.tableOrder.aggregate({
      where: {
        restaurantId,
        status: { in: ["PAID", "COMPLETED"] },
        isNoShow: false,
        createdAt: { gte: from, lte: to },
      },
      _avg: { totalAmountDZD: true },
    }),
    // 4. Réservations en ligne honorées qui étaient sous surveillance (score < 80 ou confirmation manuelle)
    prisma.reservation.count({
      where: {
        restaurantId,
        type: "ONLINE",
        status: "COMPLETED",
        completedAt: { gte: from, lte: to },
        OR: [
          { requiresManualConfirm: true },
          { guestProfile: { reliabilityScore: { lt: 80 } } },
        ],
      },
    }),
    computeChannelRevenueBreakdown(restaurantId, { from, to }),
  ]);

  const onlineBookingsRevenueDzd = onlineNoPromoOrders._sum.totalAmountDZD ?? 0;
  const onlineBookingsCovers = onlineCoversAgg._sum.covers ?? 0;
  const promoSlotsRevenueDzd = promoOrdersAgg._sum.totalAmountDZD ?? 0;
  const promoSlotsTablesCount = promoOrdersAgg._count.id ?? 0;
  const qrUpsellRevenueDzd = qrItemsAgg._sum.totalPriceDZD ?? 0;
  const qrUpsellItemsCount = qrItemsAgg._sum.quantity ?? 0;

  const averageTicketDzd = Math.round(
    allPaidOrdersAgg._avg.totalAmountDZD ?? 2500
  );
  const estimatedSavedNoShowsDzd = Math.round(
    monitoredCompletedCount * AVOIDED_NOSHOW_RATE * averageTicketDzd
  );

  const totalMeasuredRevenueDzd =
    onlineBookingsRevenueDzd + promoSlotsRevenueDzd + qrUpsellRevenueDzd;
  const totalWithSavingsDzd =
    totalMeasuredRevenueDzd + estimatedSavedNoShowsDzd;
  const monthlySubscriptionDzd = DEFAULT_MONTHLY_SUBSCRIPTION_DZD;
  const roiMultiplier = Number(
    (totalWithSavingsDzd / monthlySubscriptionDzd).toFixed(1)
  );

  const { detailedOrders: _omit, ...channelBreakdown } = channelFull;

  return {
    restaurantId,
    fromIso,
    toIso,
    onlineBookingsRevenueDzd,
    onlineBookingsCovers,
    promoSlotsRevenueDzd,
    promoSlotsTablesCount,
    qrUpsellRevenueDzd,
    qrUpsellItemsCount,
    estimatedSavedNoShowsDzd,
    monitoredCompletedCount,
    averageTicketDzd,
    avoidedNoShowRatePercent: Math.round(AVOIDED_NOSHOW_RATE * 100),
    totalMeasuredRevenueDzd,
    totalWithSavingsDzd,
    monthlySubscriptionDzd,
    roiMultiplier,
    channelBreakdown,
  };
}

/**
 * Calcule le ROI mesurable GoResto avec cache Next.js de 5 minutes.
 */
export async function calculateRestaurantRoi(
  restaurantId: string,
  range: { from: Date; to: Date }
): Promise<RestaurantRoiReport> {
  const fromIso = range.from.toISOString();
  const toIso = range.to.toISOString();

  const cachedFn = unstable_cache(
    () => computeRestaurantRoiUncached(restaurantId, fromIso, toIso),
    ["restaurant-roi", restaurantId, fromIso.slice(0, 13), toIso.slice(0, 13)],
    { revalidate: 300 }
  );

  return cachedFn();
}
