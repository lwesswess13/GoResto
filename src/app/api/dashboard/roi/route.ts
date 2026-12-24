import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { calculateRestaurantRoi } from "@/lib/roi-calculator";
import {
  startOfDay,
  endOfDay,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
} from "date-fns";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "30d";
    let restaurantId = searchParams.get("restaurantId");

    if (!restaurantId) {
      const membership = await prisma.restaurantMember.findFirst({
        where: { userId: session.user.id },
        select: { restaurantId: true },
      });
      restaurantId = membership?.restaurantId ?? null;
    }

    if (!restaurantId) {
      return NextResponse.json(
        { error: "Aucun établissement associé." },
        { status: 404 }
      );
    }

    const ctx = await requireTenantAccess(restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return NextResponse.json(
        { error: "Accès réservé au propriétaire ou gérant." },
        { status: 403 }
      );
    }

    const now = new Date();
    let from: Date;
    let to: Date = endOfDay(now);

    if (period === "current_month") {
      from = startOfMonth(now);
    } else if (period === "last_month") {
      const prev = subMonths(now, 1);
      from = startOfMonth(prev);
      to = endOfMonth(prev);
    } else {
      from = startOfDay(subDays(now, 30));
    }

    const report = await calculateRestaurantRoi(restaurantId, { from, to });
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    console.error("Erreur GET /api/dashboard/roi:", error);
    return NextResponse.json(
      { error: "Impossible de calculer le ROI." },
      { status: 500 }
    );
  }
}
