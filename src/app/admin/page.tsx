import { Suspense } from "react";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { startOfDay } from "date-fns";
import {
  Store,
  CalendarDays,
  Users,
  MessageSquare,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Banknote,
  Ban,
  TrendingUp,
  Flag,
} from "lucide-react";

async function AdminDashboardContent() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const todayStart = startOfDay(new Date());

  const [
    totalRestaurants,
    activeRestaurants,
    pendingRestaurants,
    suspendedRestaurants,
    totalReservations,
    noShowReservations,
    totalUsers,
    pendingReviewsCount,
    openReportsCount,
    totalGmvAgg,
    todayGmvAgg,
    gmvByRestaurant,
    recentRestaurants,
  ] = await Promise.all([
    prisma.restaurant.count(),
    prisma.restaurant.count({ where: { status: "ACTIVE" } }),
    prisma.restaurant.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.restaurant.count({ where: { status: "SUSPENDED" } }),
    prisma.reservation.count(),
    prisma.reservation.count({ where: { status: "NO_SHOW" } }),
    prisma.user.count(),
    prisma.review.count({ where: { status: "PENDING_MODERATION" } }),
    prisma.report.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.tableOrder.aggregate({
      where: { status: "PAID" },
      _sum: { totalAmountDZD: true },
      _count: { id: true },
    }),
    prisma.tableOrder.aggregate({
      where: { status: "PAID", createdAt: { gte: todayStart } },
      _sum: { totalAmountDZD: true },
    }),
    prisma.tableOrder.groupBy({
      by: ["restaurantId"],
      where: { status: "PAID" },
      _sum: { totalAmountDZD: true },
      _count: { id: true },
      orderBy: { _sum: { totalAmountDZD: "desc" } },
      take: 5,
    }),
    prisma.restaurant.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        commune: {
          include: { wilaya: true },
        },
      },
    }),
  ]);

  const totalGmvDZD = totalGmvAgg._sum.totalAmountDZD ?? 0;
  const totalPaidOrders = totalGmvAgg._count.id ?? 0;
  const todayGmvDZD = todayGmvAgg._sum.totalAmountDZD ?? 0;
  const noShowRate =
    totalReservations > 0
      ? Math.round((noShowReservations / totalReservations) * 1000) / 10
      : 0;

  const topRestaurantIds = gmvByRestaurant.map((g) => g.restaurantId);
  const topRestaurantsMeta =
    topRestaurantIds.length > 0
      ? await prisma.restaurant.findMany({
          where: { id: { in: topRestaurantIds } },
          select: { id: true, name: true, status: true },
        })
      : [];
  const topMetaMap = new Map(topRestaurantsMeta.map((r) => [r.id, r]));

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Command Center GoResto Algérie
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Supervision globale : volume d&apos;affaires, contrôle KYB, suspensions et flux en direct.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/restaurants"
            className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-foreground text-xs font-semibold transition-colors"
          >
            Gérer les Restaurants
          </Link>
          <Link
            href="/admin/activity"
            className="px-4 py-2 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 text-foreground text-xs font-bold transition-colors"
          >
            Flux Live
          </Link>
        </div>
      </div>

      {/* Alertes prioritaires */}
      {(pendingRestaurants > 0 || suspendedRestaurants > 0 || pendingReviewsCount > 0 || openReportsCount > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {openReportsCount > 0 && (
            <Link
              href="/admin/reports"
              className="p-4 bg-rose-500/15 border border-rose-500/40 rounded-2xl flex items-center justify-between gap-3 hover:bg-rose-500/20 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Flag className="h-5 w-5 text-rose-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-rose-300">
                    {openReportsCount} signalement(s) ouvert(s)
                  </p>
                  <p className="text-[11px] text-rose-200/70">Clients & Restaurateurs</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-rose-400" />
            </Link>
          )}
          {pendingRestaurants > 0 && (
            <Link
              href="/admin/restaurants"
              className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-between gap-3 hover:bg-amber-500/15 transition-colors"
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-amber-300">
                    {pendingRestaurants} dossier(s) KYB en attente
                  </p>
                  <p className="text-[11px] text-amber-200/70">Cliquer pour valider</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-amber-400" />
            </Link>
          )}

          {suspendedRestaurants > 0 && (
            <Link
              href="/admin/restaurants"
              className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-between gap-3 hover:bg-rose-500/15 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Ban className="h-5 w-5 text-rose-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-rose-300">
                    {suspendedRestaurants} restaurant(s) suspendu(s)
                  </p>
                  <p className="text-[11px] text-rose-200/70">Voir les motifs</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-rose-400" />
            </Link>
          )}

          {pendingReviewsCount > 0 && (
            <Link
              href="/admin/reviews"
              className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-2xl flex items-center justify-between gap-3 hover:bg-purple-500/15 transition-colors"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="h-5 w-5 text-purple-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-purple-300">
                    {pendingReviewsCount} avis à modérer
                  </p>
                  <p className="text-[11px] text-purple-200/70">Contrôle qualité</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-purple-400" />
            </Link>
          )}
        </div>
      )}

      {/* KPIs Globaux */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border p-5 rounded-2xl">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              GMV Plateforme (POS)
            </span>
            <Banknote className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400">
            {totalGmvDZD.toLocaleString("fr-DZ")} DA
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            Aujourd&apos;hui : {todayGmvDZD.toLocaleString("fr-DZ")} DA ({totalPaidOrders} tickets)
          </p>
        </div>

        <div className="bg-card border border-border p-5 rounded-2xl">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Restaurants Actifs
            </span>
            <Store className="h-4 w-4 text-[#D94E28]" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {activeRestaurants}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              / {totalRestaurants}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            {pendingRestaurants} en attente • {suspendedRestaurants} suspendu(s)
          </p>
        </div>

        <div className="bg-card border border-border p-5 rounded-2xl">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Réservations & No-Show
            </span>
            <CalendarDays className="h-4 w-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {totalReservations}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            Taux No-Show global : <span className="font-bold text-amber-400">{noShowRate}%</span>
          </p>
        </div>

        <div className="bg-card border border-border p-5 rounded-2xl">
          <div className="flex items-center justify-between text-muted-foreground mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Utilisateurs Inscrits
            </span>
            <Users className="h-4 w-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-foreground">{totalUsers}</div>
          <p className="text-[11px] text-muted-foreground mt-1">
            <Link href="/admin/users" className="text-blue-400 hover:underline">
              Gérer les rôles & comptes →
            </Link>
          </p>
        </div>
      </div>

      {/* Classement CA + Derniers établissements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              Top Restaurants par CA Encaissé
            </h2>
          </div>

          {gmvByRestaurant.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucune commande encaissée pour le moment.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {gmvByRestaurant.map((row, idx) => {
                const meta = topMetaMap.get(row.restaurantId);
                return (
                  <div
                    key={row.restaurantId}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-muted text-xs font-bold flex items-center justify-center text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {meta?.name ?? "Restaurant"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {row._count.id} ticket(s) payé(s)
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-sm text-emerald-400 shrink-0">
                      {(row._sum.totalAmountDZD ?? 0).toLocaleString("fr-DZ")} DA
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Derniers établissements enregistrés
            </h2>
            <Link
              href="/admin/restaurants"
              className="text-xs font-semibold text-[#D94E28] hover:underline inline-flex items-center gap-1"
            >
              <span>Tout gérer</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentRestaurants.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucun restaurant enregistré pour le moment.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentRestaurants.map((resto) => (
                <div
                  key={resto.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-zinc-950/50 transition-colors"
                >
                  <div>
                    <h3 className="font-bold text-xs text-foreground">{resto.name}</h3>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {resto.commune.nameFr} ({resto.commune.wilaya.nameFr})
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      resto.status === "ACTIVE"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : resto.status === "PENDING_REVIEW"
                        ? "bg-amber-500/15 text-amber-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {resto.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminDashboardSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
      <Loader2 className="h-6 w-6 animate-spin text-[#D94E28]" />
      <p className="text-xs">Chargement du Command Center...</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
