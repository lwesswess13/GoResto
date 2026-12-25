import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantAccess } from "@/lib/rbac";
import prisma from "@/lib/prisma";

const LiveSyncQuerySchema = z.object({
  restaurantId: z.string().uuid("restaurantId invalide"),
  since: z.string().max(64).optional(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parsed = LiveSyncQuerySchema.safeParse({
    restaurantId: searchParams.get("restaurantId") ?? "",
    since: searchParams.get("since") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Paramètres invalides" },
      { status: 400 }
    );
  }

  const { restaurantId, since: lastSyncStr } = parsed.data;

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
    take: 50,
    orderBy: { createdAt: "desc" },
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
