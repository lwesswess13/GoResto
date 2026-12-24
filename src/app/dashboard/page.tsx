import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { startOfDay, endOfDay, subDays } from "date-fns";
import { calculateRestaurantRoi } from "@/lib/roi-calculator";
import { RoiSummaryCard } from "@/components/dashboard/RoiSummaryCard";
import {
  LayoutDashboard,
  QrCode,
  Sparkles,
  ArrowRight,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership?.restaurant) {
    redirect("/devenir-partenaire");
  }

  const isManager =
    membership.role === "OWNER" ||
    membership.role === "MANAGER" ||
    session.user.role === "SUPER_ADMIN";

  if (!isManager) {
    redirect("/pro");
  }

  const now = new Date();
  const initialRoi = await calculateRestaurantRoi(membership.restaurantId, {
    from: startOfDay(subDays(now, 30)),
    to: endOfDay(now),
  });

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-extrabold">
              Tableau de bord · {membership.restaurant.name}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Pilotage de votre rentabilité GoResto et raccourcis opérationnels.
            </p>
          </div>
          <Link
            href="/pro"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-4 py-2.5 text-xs font-extrabold text-[#0F0E0D]"
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Ouvrir le Cockpit Salle &amp; POS</span>
          </Link>
        </div>

        <RoiSummaryCard
          restaurantId={membership.restaurantId}
          restaurantName={membership.restaurant.name}
          initialReport={initialRoi}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href="/dashboard/tables/qr-codes"
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 hover:border-amber-500/35 transition"
          >
            <div className="flex items-center gap-3">
              <QrCode className="h-6 w-6 text-[#F59E0B]" />
              <div>
                <p className="text-sm font-bold">Chevalets QR Code PDF</p>
                <p className="text-xs text-muted-foreground">
                  Générer et imprimer les QR codes de vos tables
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>

          <Link
            href="/dashboard/menu/import-ai"
            className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 hover:border-amber-500/35 transition"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="h-6 w-6 text-[#F59E0B]" />
              <div>
                <p className="text-sm font-bold">Import Express Menu IA</p>
                <p className="text-xs text-muted-foreground">
                  Digitaliser votre carte papier par photo
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </div>
    </div>
  );
}
