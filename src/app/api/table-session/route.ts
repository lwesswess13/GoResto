import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { TableOrderStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const qrToken = searchParams.get("qrToken");
    const orderId = searchParams.get("orderId");

    if (!qrToken && !orderId) {
      return NextResponse.json(
        { error: "qrToken ou orderId requis." },
        { status: 400 }
      );
    }

    if (orderId && !qrToken) {
      const order = await prisma.tableOrder.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          status: true,
          subtotalDZD: true,
          discountDZD: true,
          promoDiscountDZD: true,
          goPointsDiscountDZD: true,
          totalAmountDZD: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              variantName: true,
              quantity: true,
              unitPriceDZD: true,
              totalPriceDZD: true,
              status: true,
              notes: true,
              menuItem: { select: { nameFr: true } },
            },
          },
        },
      });
      if (!order) {
        return NextResponse.json({ error: "Introuvable" }, { status: 404 });
      }
      return NextResponse.json({
        status: order.status,
        activeOrder: {
          ...order,
          items: order.items.map((i) => ({
            id: i.id,
            menuItemName: i.menuItem.nameFr,
            variantName: i.variantName,
            quantity: i.quantity,
            unitPriceDZD: i.unitPriceDZD,
            totalPriceDZD: i.totalPriceDZD,
            status: i.status,
            notes: i.notes,
          })),
        },
      });
    }

    const table = await prisma.diningTable.findUnique({
      where: { qrToken: qrToken! },
      select: { id: true, restaurantId: true, isActive: true },
    });

    if (!table || !table.isActive) {
      return NextResponse.json({ error: "Table invalide" }, { status: 404 });
    }

    const [activeSession, activeOrder] = await Promise.all([
      prisma.tableSession.findFirst({
        where: { tableId: table.id, status: "ACTIVE" },
        orderBy: { startedAt: "desc" },
        select: { id: true, startedAt: true },
      }),
      prisma.tableOrder.findFirst({
        where: {
          restaurantId: table.restaurantId,
          diningTableId: table.id,
          status: { in: ACTIVE_ORDER_STATUSES },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          subtotalDZD: true,
          discountDZD: true,
          promoDiscountDZD: true,
          goPointsDiscountDZD: true,
          totalAmountDZD: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              variantName: true,
              quantity: true,
              unitPriceDZD: true,
              totalPriceDZD: true,
              status: true,
              notes: true,
              menuItem: { select: { nameFr: true } },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      sessionStartedAt: activeSession?.startedAt?.toISOString() ?? null,
      status: activeOrder?.status ?? null,
      activeOrder: activeOrder
        ? {
            id: activeOrder.id,
            status: activeOrder.status,
            subtotalDZD: activeOrder.subtotalDZD,
            discountDZD: activeOrder.discountDZD,
            promoDiscountDZD: activeOrder.promoDiscountDZD,
            goPointsDiscountDZD: activeOrder.goPointsDiscountDZD,
            totalAmountDZD: activeOrder.totalAmountDZD,
            items: activeOrder.items.map((i) => ({
              id: i.id,
              menuItemName: i.menuItem.nameFr,
              variantName: i.variantName,
              quantity: i.quantity,
              unitPriceDZD: i.unitPriceDZD,
              totalPriceDZD: i.totalPriceDZD,
              status: i.status,
              notes: i.notes,
            })),
          }
        : null,
    });
  } catch {
    return NextResponse.json(
      { error: "Erreur serveur table-session" },
      { status: 500 }
    );
  }
}
