import prisma from "@/lib/prisma";

export interface ChannelOrderDetail {
  id: string;
  channel: "Sur place" | "Click & Collect";
  codeOrTable: string;
  timeIso: string;
  paymentMethod: string;
  status: string;
  amountDZD: number;
  customerName: string;
}

export interface ChannelRevenueBreakdown {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  dineInRevenue: number;
  dineInOrdersCount: number;
  dineInAverageBasket: number;
  dineInSharePercent: number;
  takeawayRevenue: number;
  takeawayOrdersCount: number;
  takeawayAverageBasket: number;
  takeawaySharePercent: number;
  noShowCount: number;
  noShowEstimatedLoss: number;
  totalCashDZD: number;
  totalCardDZD: number;
  detailedOrders: ChannelOrderDetail[];
}

export async function computeChannelRevenueBreakdown(
  restaurantId: string,
  range?: { from?: Date; to?: Date }
): Promise<ChannelRevenueBreakdown> {
  const dateFilter =
    range?.from || range?.to
      ? {
          ...(range.from ? { gte: range.from } : {}),
          ...(range.to ? { lte: range.to } : {}),
        }
      : undefined;

  const [paidOrders, completedReservations, noShowOrders] = await Promise.all([
    prisma.tableOrder.findMany({
      where: {
        restaurantId,
        status: { in: ["PAID", "COMPLETED"] },
        isNoShow: false,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      include: {
        payments: { where: { status: "COMPLETED" } },
        diningTable: { select: { name: true } },
        reservation: { select: { guestName: true, covers: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.reservation.findMany({
      where: {
        restaurantId,
        status: "COMPLETED",
        ...(dateFilter ? { date: dateFilter } : {}),
      },
      orderBy: { completedAt: "desc" },
    }),
    prisma.tableOrder.findMany({
      where: {
        restaurantId,
        orderType: "TAKEAWAY",
        isNoShow: true,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      select: { totalAmountDZD: true },
    }),
  ]);

  let totalCashDZD = 0;
  let totalCardDZD = 0;
  let dineInRevenue = 0;
  let dineInOrdersCount = 0;
  let takeawayRevenue = 0;
  let takeawayOrdersCount = 0;

  const detailedOrders: ChannelOrderDetail[] = [];

  for (const ord of paidOrders) {
    if (ord.payments.length === 0) {
      totalCashDZD += ord.totalAmountDZD;
    } else {
      for (const pay of ord.payments) {
        if (pay.method === "EDAHABIA_CIB" || pay.method === "QR_CODE") {
          totalCardDZD += pay.amountDZD;
        } else {
          totalCashDZD += pay.amountDZD;
        }
      }
    }

    const isTakeaway = ord.orderType === "TAKEAWAY";
    if (isTakeaway) {
      takeawayRevenue += ord.totalAmountDZD;
      takeawayOrdersCount += 1;
    } else {
      dineInRevenue += ord.totalAmountDZD;
      dineInOrdersCount += 1;
    }

    detailedOrders.push({
      id: ord.id,
      channel: isTakeaway ? "Click & Collect" : "Sur place",
      codeOrTable: isTakeaway
        ? ord.pickupCode
          ? `#${ord.pickupCode.replace(/^#/, "")}`
          : "À emporter"
        : ord.diningTable?.name ?? "Sur place",
      timeIso: (ord.paidAt ?? ord.updatedAt).toISOString(),
      paymentMethod: ord.payments.map((p) => p.method).join(" + ") || "CASH",
      status: ord.status,
      amountDZD: ord.totalAmountDZD,
      customerName:
        ord.customerName ?? ord.reservation?.guestName ?? "Client passage",
    });
  }

  // Réservations clôturées autonomes (non liées à un TableOrder)
  const standaloneReservations = completedReservations.filter(
    (r) =>
      !paidOrders.some((o) => o.reservationId === r.id) &&
      (r.billAmountDZD || 0) > 0
  );

  for (const res of standaloneReservations) {
    const amount = res.billAmountDZD || 0;
    dineInRevenue += amount;
    dineInOrdersCount += 1;
    totalCashDZD += amount;

    detailedOrders.push({
      id: `res-${res.id}`,
      channel: "Sur place",
      codeOrTable: "Réservation",
      timeIso: (res.completedAt ?? res.updatedAt).toISOString(),
      paymentMethod: "CASH",
      status: res.status,
      amountDZD: amount,
      customerName: res.guestName,
    });
  }

  const totalRevenue = dineInRevenue + takeawayRevenue;
  const totalOrders = dineInOrdersCount + takeawayOrdersCount;
  const averageOrderValue =
    totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const dineInAverageBasket =
    dineInOrdersCount > 0 ? Math.round(dineInRevenue / dineInOrdersCount) : 0;
  const takeawayAverageBasket =
    takeawayOrdersCount > 0
      ? Math.round(takeawayRevenue / takeawayOrdersCount)
      : 0;

  const dineInSharePercent =
    totalRevenue > 0 ? Math.round((dineInRevenue / totalRevenue) * 100) : 0;
  const takeawaySharePercent =
    totalRevenue > 0 ? 100 - dineInSharePercent : 0;

  const noShowCount = noShowOrders.length;
  const noShowEstimatedLoss = noShowOrders.reduce(
    (sum, o) => sum + o.totalAmountDZD,
    0
  );

  return {
    totalRevenue,
    totalOrders,
    averageOrderValue,
    dineInRevenue,
    dineInOrdersCount,
    dineInAverageBasket,
    dineInSharePercent,
    takeawayRevenue,
    takeawayOrdersCount,
    takeawayAverageBasket,
    takeawaySharePercent,
    noShowCount,
    noShowEstimatedLoss,
    totalCashDZD,
    totalCardDZD,
    detailedOrders,
  };
}
