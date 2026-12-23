import { NextRequest, NextResponse } from "next/server";
import { requireTenantAccess } from "@/lib/rbac";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const restaurantId = searchParams.get("restaurantId");
  const lastSyncStr = searchParams.get("since");

  if (!restaurantId) {
    return NextResponse.json({ error: "Missing restaurantId" }, { status: 400 });
  }

  try {
    await requireTenantAccess(restaurantId);
  } catch {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const parsedSince = lastSyncStr ? new Date(lastSyncStr) : new Date(Date.now() - 60000);
  const sinceDate = Number.isNaN(parsedSince.getTime())
    ? new Date(Date.now() - 60000)
    : parsedSince;

  const newBookings = await prisma.reservation.findMany({
    where: {
      restaurantId,
      createdAt: { gt: sinceDate },
    },
    select: {
      id: true,
      referenceNumber: true,
      guestName: true,
      guestPhone: true,
      covers: true,
      time: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    hasNew: newBookings.length > 0,
    bookings: newBookings,
    serverTime: new Date().toISOString(),
  });
}
