import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const customerId = searchParams.get("customerId") || session.user.id;

  const isAdmin =
    session.user.role === "ADMIN" || session.user.role === "SUPER_ADMIN";
  if (customerId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  try {
    const activeSession = await prisma.tableSession.findFirst({
      where: {
        customerId,
        status: "ACTIVE",
      },
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        restaurantId: true,
        tableId: true,
        status: true,
        startedAt: true,
      },
    });

    if (activeSession) {
      return NextResponse.json({ activeSession });
    }

    // Fallback : vérifier si le client a une réservation au statut SEATED avec une table assignée
    const seatedReservation = await prisma.reservation.findFirst({
      where: {
        userId: customerId,
        status: "SEATED",
      },
      orderBy: { seatedAt: "desc" },
      select: {
        id: true,
        restaurantId: true,
        tableId: true,
        seatedAt: true,
        assignedTables: {
          take: 1,
          select: { tableId: true },
        },
      },
    });

    const resolvedTableId =
      seatedReservation?.tableId ??
      seatedReservation?.assignedTables[0]?.tableId ??
      null;

    if (seatedReservation && resolvedTableId) {
      return NextResponse.json({
        activeSession: {
          id: seatedReservation.id,
          restaurantId: seatedReservation.restaurantId,
          tableId: resolvedTableId,
          status: "ACTIVE",
          startedAt: seatedReservation.seatedAt ?? new Date(),
        },
      });
    }

    return NextResponse.json({ activeSession: null });
  } catch {
    return NextResponse.json({ activeSession: null }, { status: 200 });
  }
}
