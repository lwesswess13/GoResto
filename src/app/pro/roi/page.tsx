import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { startOfDay, endOfDay, subDays } from "date-fns";
import { TrendingUp, Lock } from "lucide-react";
import { calculateRestaurantRoi } from "@/lib/roi-calculator";
import { RoiSummaryCard } from "@/components/dashboard/RoiSummaryCard";

export const dynamic = "force-dynamic";

export default async function ProRoiPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/roi");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership?.restaurant) {
    redirect("/pro");
  }

  const isManager =
    membership.role === "OWNER" ||
    membership.role === "MANAGER" ||
    session.user.role === "SUPER_ADMIN";

  if (!isManager) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-6 flex items-center gap-3 text-amber-300 text-xs">
        <Lock className="h-5 w-5 shrink-0" />
        <span>
          L&apos;analyse ROI GoResto est réservée au propriétaire ou gérant de
          l&apos;établissement.
        </span>
      </div>
    );
  }

  const initialRoi = await calculateRestaurantRoi(membership.restaurantId, {
    from: startOfDay(subDays(new Date(), 30)),
    to: endOfDay(new Date()),
  });

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
          <TrendingUp className="h-6 w-6 text-[#F59E0B]" />
          <span>ROI GoResto &amp; Performance Canaux</span>
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          {membership.restaurant.name} • Valeur générée, comparaison Sur place vs
          Click &amp; Collect et rentabilité.
        </p>
      </div>

      <RoiSummaryCard
        restaurantId={membership.restaurantId}
        restaurantName={membership.restaurant.name}
        initialReport={initialRoi}
      />
    </div>
  );
}
