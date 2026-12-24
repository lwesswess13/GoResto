import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, parseISO, startOfDay as dateStartOfDay, endOfDay as dateEndOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Users,
  CalendarDays,
  Clock,
  Phone,
  DollarSign,
  Armchair,
  AlertTriangle,
} from "lucide-react";
import { ProDateNavigation } from "@/components/pro/ProDateNavigation";
import { WalkInReservationModal } from "@/components/pro/WalkInReservationModal";
import { ShareKitCard } from "@/components/pro/ShareKitCard";
import { InteractiveFloorPlan } from "@/components/pro/InteractiveFloorPlan";
import { LiveStatusButton } from "@/components/shared/LiveStatusButton";
import { ReliabilityScoreBadge } from "@/components/pro/ReliabilityScoreBadge";
import { batchComputeReliabilityProfiles } from "@/modules/pro/no-show-actions";

interface ProDashboardPageProps {
  searchParams: Promise<{
    date?: string;
  }>;
}

export default async function ProDashboardPage({ searchParams }: ProDashboardPageProps) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          tables: {
            where: { isActive: true },
            orderBy: { name: "asc" },
          },
          diningAreas: true,
        },
      },
    },
  });

  if (!membership?.restaurant) {
    redirect("/devenir-partenaire");
  }

  const restaurant = membership.restaurant;
  const resolvedParams = await searchParams;
  const targetDateStr = resolvedParams.date || format(new Date(), "yyyy-MM-dd");

  const queryDate = parseISO(targetDateStr);
  const startOfDay = new Date(queryDate);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(queryDate);
  endOfDay.setHours(23, 59, 59, 999);

  // Récupération des réservations de la journée ciblée + carte pour le tiroir POS rapide
  const [reservations, menuCategories] = await Promise.all([
    prisma.reservation.findMany({
      where: {
        restaurantId: restaurant.id,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        table: true,
        guestProfile: {
          select: { reliabilityScore: true },
        },
      },
      orderBy: {
        time: "asc",
      },
    }),
    prisma.menuCategory.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { isAvailable: true },
          orderBy: { nameFr: "asc" },
          select: {
            id: true,
            nameFr: true,
            description: true,
            priceDZD: true,
            isAvailable: true,
          },
        },
      },
    }),
  ]);

  // Calcul groupé du GoResto Reliability Score pour tous les clients du jour
  const reliabilityProfiles = await batchComputeReliabilityProfiles(
    reservations.map((r) => r.guestPhone)
  );
  const reservationsWithHistory = reservations.map((res) => ({
    ...res,
    reliability: reliabilityProfiles[res.guestPhone],
  }));

  const confirmedReservations = reservations.filter(
    (r) => r.status === "CONFIRMED" || r.status === "SEATED" || r.status === "COMPLETED"
  );
  const totalCovers = confirmedReservations.reduce((sum, r) => sum + r.covers, 0);
  const pendingCount = reservations.filter((r) => r.status === "PENDING").length;

  const todayStart = dateStartOfDay(new Date());
  const todayEnd = dateEndOfDay(new Date());

  const [todayOrdersAgg, todayWasteCount, todayVarianceCount, todayCancelCount, activeTableSessions, todaySubmittedOrders] =
    await Promise.all([
      prisma.tableOrder.aggregate({
        where: {
          restaurantId: restaurant.id,
          status: { in: ["PAID", "COMPLETED"] },
          isNoShow: false,
          updatedAt: { gte: todayStart, lte: todayEnd },
        },
        _sum: { totalAmountDZD: true },
      }),
      prisma.stockWaste.count({
        where: {
          restaurantId: restaurant.id,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      prisma.dailyCashRegister.count({
        where: {
          restaurantId: restaurant.id,
          date: { gte: todayStart, lte: todayEnd },
          cashVarianceDZD: { not: 0 },
        },
      }),
      prisma.tableOrder.count({
        where: {
          restaurantId: restaurant.id,
          status: "CANCELLED",
          updatedAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      prisma.tableSession.findMany({
        where: { restaurantId: restaurant.id, status: "ACTIVE" },
        orderBy: { startedAt: "desc" },
        select: { tableId: true, startedAt: true },
      }),
      prisma.tableOrder.findMany({
        where: {
          restaurantId: restaurant.id,
          diningTableId: { not: null },
          submittedAt: { gte: todayStart, lte: todayEnd },
          items: { some: {} },
        },
        select: { diningTableId: true, submittedAt: true },
      }),
    ]);

  const activeOrdersByTable = new Set(
    todaySubmittedOrders.map((o) => o.diningTableId).filter(Boolean)
  );
  const sessionByTable = new Map(
    activeTableSessions.map((s) => [s.tableId, s.startedAt])
  );

  // Temps moyen pour passer la 1re commande (submittedAt - TableSession.startedAt)
  const firstOrderDiffs: number[] = [];
  for (const s of activeTableSessions) {
    const matchingOrder = todaySubmittedOrders.find(
      (o) => o.diningTableId === s.tableId && o.submittedAt
    );
    if (matchingOrder?.submittedAt) {
      const diffMin = Math.max(
        0,
        Math.round(
          (matchingOrder.submittedAt.getTime() - s.startedAt.getTime()) / 60000
        )
      );
      if (diffMin <= 120) firstOrderDiffs.push(diffMin);
    }
  }
  const avgFirstOrderMinutes =
    firstOrderDiffs.length > 0
      ? Math.round(
          firstOrderDiffs.reduce((a, b) => a + b, 0) / firstOrderDiffs.length
        )
      : null;

  const todayRevenueDZD = todayOrdersAgg._sum.totalAmountDZD ?? 0;
  const occupiedTablesCount = restaurant.tables.filter(
    (t) => t.liveStatus === "OCCUPIED"
  ).length;
  const totalActiveTablesCount = restaurant.tables.length;
  const todayAlertsCount =
    todayWasteCount + todayVarianceCount + todayCancelCount;

  const isToday = format(new Date(), "yyyy-MM-dd") === targetDateStr;
  const formattedHeaderDate = format(queryDate, "EEEE d MMMM yyyy", { locale: fr });

  return (
    <div className="space-y-4 text-foreground">
      {/* 3 Chiffres, Point Barre — Mode Rush */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-emerald-500/30 bg-card p-3.5 text-foreground shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>CA du jour</span>
            <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1 text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
            {todayRevenueDZD.toLocaleString("fr-DZ")} DA
          </p>
        </div>

        <div className="rounded-2xl border border-[#F59E0B]/30 bg-card p-3.5 text-foreground shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Tables occupées</span>
            <Armchair className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-1 text-2xl font-black font-mono text-[#F59E0B] tabular-nums">
            {occupiedTablesCount}{" "}
            <span className="text-sm font-semibold text-muted-foreground">
              / {totalActiveTablesCount}
            </span>
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3.5 shadow-xs ${
            todayAlertsCount > 0
              ? "border-rose-500/40 bg-rose-500/10 text-foreground"
              : "border-border bg-card text-foreground"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Alertes du jour</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                todayAlertsCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
            />
          </div>
          <p
            className={`mt-1 text-2xl font-black font-mono tabular-nums ${
              todayAlertsCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground"
            }`}
          >
            {todayAlertsCount}
          </p>
        </div>
      </div>

      {/* En-tête compact */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight capitalize">
              {formattedHeaderDate}
            </h1>
            {isToday ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Service En Direct
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                Prévisionnel
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {restaurant.name} • Plan de salle et réservations du jour.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-card border border-border px-3 py-1.5 rounded-xl flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[#D94E28]" />
            <div>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
                Couverts
              </span>
              <span className="text-xs font-bold tabular-nums">{totalCovers} pers.</span>
            </div>
          </div>

          <div className="bg-card border border-border px-3 py-1.5 rounded-xl flex items-center gap-2.5">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
                Remplissage
              </span>
              <span className="text-xs font-bold tabular-nums text-[var(--olive)]">
                {restaurant.defaultCapacity > 0
                  ? Math.min(100, Math.round((totalCovers / restaurant.defaultCapacity) * 100))
                  : 0}
                %
              </span>
            </div>
          </div>

          <div className="bg-card border border-border px-3 py-1.5 rounded-xl flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-amber-500" />
            <div>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
                En attente
              </span>
              <span className="text-xs font-bold tabular-nums">{pendingCount}</span>
            </div>
          </div>

          <WalkInReservationModal
            restaurantId={restaurant.id}
            currentDateStr={targetDateStr}
            tables={restaurant.tables.map((t) => ({
              id: t.id,
              name: t.name,
              maxCovers: t.maxCovers,
            }))}
          />
        </div>
      </div>

      {/* Navigation temporelle */}
      <ProDateNavigation currentDateStr={targetDateStr} />

      {/* Plan de salle interactif */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Plan de Salle & Disponibilité des Tables
          </h2>
          <span className="text-xs text-[var(--muted-foreground)]">
            {restaurant.tables.length} tables
          </span>
        </div>

        <InteractiveFloorPlan
          restaurantId={restaurant.id}
          restaurantName={restaurant.name}
          avgFirstOrderMinutes={avgFirstOrderMinutes}
          menuCategories={menuCategories}
          tables={restaurant.tables.map((t) => {
            const hasOrderWithItems = activeOrdersByTable.has(t.id);
            const seatedRes = reservations.find(
              (r) => r.tableId === t.id && r.status === "SEATED"
            );
            const waitingDate =
              !hasOrderWithItems && t.liveStatus === "OCCUPIED"
                ? sessionByTable.get(t.id) ?? seatedRes?.seatedAt ?? null
                : null;
            return {
              id: t.id,
              name: t.name,
              minCovers: t.minCovers,
              maxCovers: t.maxCovers,
              areaName: restaurant.diningAreas.find((a) => a.id === t.areaId)?.name || "Salle",
              liveStatus: t.liveStatus,
              waitingSinceIso: waitingDate ? waitingDate.toISOString() : null,
            };
          })}
          currentReservations={reservationsWithHistory.map((r) => ({
            id: r.id,
            time: r.time,
            covers: r.covers,
            guestName: r.guestName,
            guestPhone: r.guestPhone,
            reliabilityScore:
              r.guestProfile?.reliabilityScore ?? r.reliability?.score ?? 100,
            promoDiscountPercent: r.promoDiscountPercent,
            requiresManualConfirm: r.requiresManualConfirm,
            status: r.status,
            tableId: r.tableId,
          }))}
        />
      </section>

      {/* Cahier de réservations */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
          Cahier de Réservations ({reservations.length})
        </h2>

        {reservationsWithHistory.length === 0 ? (
          <div className="p-10 text-center bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--muted-foreground)] text-xs space-y-4">
            <p>Aucune réservation pour le {formattedHeaderDate}.</p>
            <div>
              <WalkInReservationModal
                restaurantId={restaurant.id}
                currentDateStr={targetDateStr}
                tables={restaurant.tables.map((t) => ({
                  id: t.id,
                  name: t.name,
                  maxCovers: t.maxCovers,
                }))}
                buttonLabel="Ajouter une réservation manuelle"
              />
            </div>
          </div>
        ) : (
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl divide-y divide-[var(--border)] overflow-hidden shadow-xs">
            {reservationsWithHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--input-bg)]/40 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-2.5 py-1 bg-[#D94E28]/10 text-[#D94E28] font-mono font-extrabold text-xs rounded-xl">
                      {item.time}
                    </span>
                    <span className="font-bold text-sm text-[var(--foreground)]">
                      {item.guestName}
                    </span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      ({item.covers} pers.)
                    </span>

                    {item.reliability && (
                      <ReliabilityScoreBadge profile={item.reliability} />
                    )}

                    {item.table && (
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--input-bg)] border border-[var(--border)] text-[11px] font-medium text-[var(--foreground)]">
                        Table : {item.table.name}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)] font-mono">
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3 text-[#D94E28]" />
                      {item.guestPhone}
                    </span>
                    <span>Réf : {item.referenceNumber}</span>
                  </div>

                  {item.specialRequests && (
                    <div className="p-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs text-[var(--foreground)] max-w-xl">
                      <span className="font-bold text-[#D94E28]">Demande :</span> {item.specialRequests}
                    </div>
                  )}
                </div>

                <div className="shrink-0">
                  <LiveStatusButton
                    reservationId={item.id}
                    initialStatus={item.status}
                    guestName={item.guestName}
                    requireBillAmount={restaurant.requireBillAmountOnExit}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Kit de partage */}
      <ShareKitCard slug={restaurant.slug} restaurantName={restaurant.name} />
    </div>
  );
}
