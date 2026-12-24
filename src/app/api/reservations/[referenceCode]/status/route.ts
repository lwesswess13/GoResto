import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { verifyGuestAccessToken } from "@/lib/security-guards";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ referenceCode: string }> }
) {
  try {
    const { referenceCode } = await context.params;
    const token = new URL(req.url).searchParams.get("token");
    const session = await auth();

    const reservation = await prisma.reservation.findUnique({
      where: { referenceNumber: referenceCode },
      select: {
        id: true,
        userId: true,
        guestAccessTokenHash: true,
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

    const isOwner = Boolean(session?.user?.id && reservation.userId === session.user.id);
    const isAdmin =
      session?.user?.role === "ADMIN" || session?.user?.role === "SUPER_ADMIN";
    const hasValidGuestToken = Boolean(
      token &&
        reservation.guestAccessTokenHash &&
        verifyGuestAccessToken(token, reservation.guestAccessTokenHash)
    );

    if (!isOwner && !isAdmin && !hasValidGuestToken) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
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
