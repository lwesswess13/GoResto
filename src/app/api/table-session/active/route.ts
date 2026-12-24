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

    return NextResponse.json({ activeSession });
  } catch {
    return NextResponse.json({ activeSession: null }, { status: 200 });
  }
}
