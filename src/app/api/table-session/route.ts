import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { TableOrderStatus } from "@prisma/client";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/security-guards";

export const dynamic = "force-dynamic";

const TableSessionQuerySchema = z.object({
  qrToken: z.string().trim().min(4, "qrToken requis.").max(64, "qrToken invalide."),
});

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
    const meta = await getRequestMeta();
    const rl = checkRateLimit(`table-session:${meta.ipAddress}`, RATE_LIMITS.POS_MUTATION);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = TableSessionQuerySchema.safeParse({
      qrToken: searchParams.get("qrToken") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "qrToken requis." },
        { status: 400 }
      );
    }

    const { qrToken } = parsed.data;

    const table = await prisma.diningTable.findUnique({
      where: { qrToken },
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
