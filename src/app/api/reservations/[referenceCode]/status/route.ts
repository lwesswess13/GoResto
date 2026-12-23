import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ referenceCode: string }> }
) {
  try {
    const { referenceCode } = await context.params;
    const reservation = await prisma.reservation.findUnique({
      where: { referenceNumber: referenceCode },
      select: {
        id: true,
        status: true,
        restaurant: { select: { slug: true } },
        table: { select: { qrToken: true } },
        assignedTables: {
          take: 1,
          select: { table: { select: { qrToken: true } } },
        },
      },
    });

    if (!reservation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const qrToken =
      reservation.table?.qrToken ??
      reservation.assignedTables[0]?.table?.qrToken ??
      null;

    const menuUrl = qrToken
      ? `/t/${qrToken}?reservationId=${encodeURIComponent(reservation.id)}`
      : `/restaurant/${reservation.restaurant.slug}#carte`;

    return NextResponse.json({
      id: reservation.id,
      status: reservation.status,
      menuUrl,
    });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
