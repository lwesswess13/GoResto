import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, startOfDay, endOfDay, subDays, startOfMonth, startOfYear, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { ProFinancesPeriodFilter } from "@/components/pro/ProFinancesPeriodFilter";
import { FinancesCsvExportButton } from "@/components/pro/FinancesCsvExportButton";
import { GenerateZReportButton } from "@/components/pro/GenerateZReportButton";
import { ChannelBreakdownSection } from "@/components/pro/ChannelBreakdownSection";
import { computeChannelRevenueBreakdown } from "@/lib/revenue-analytics";
import {
  DollarSign,
  CreditCard,
  Banknote,
  Users,
  RefreshCcw,
  AlertTriangle,
  Receipt,
  CheckCircle2,
  CalendarCheck,
} from "lucide-react";

interface ProFinancesPageProps {
  searchParams: Promise<{
    period?: string;
    startDate?: string;
    endDate?: string;
  }>;
}

export default async function ProFinancesPage({ searchParams }: ProFinancesPageProps) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/finances");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  const canAccess =
    membership?.role === "OWNER" ||
    membership?.role === "MANAGER" ||
    membership?.canViewFinances;

  if (!membership || !canAccess) {
    return (
      <div className="p-8 text-center max-w-md mx-auto bg-[var(--card)] rounded-2xl border border-[var(--border)] mt-12 text-[var(--foreground)]">
        <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Accès Finances Réservé</h2>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Vous n&apos;avez pas les autorisations requises pour consulter les indicateurs financiers.
        </p>
      </div>
    );
  }

  const restaurantId = membership.restaurantId;
  const resolvedParams = await searchParams;
  const period = resolvedParams.period || "today";
  const now = new Date();

  // Détermination de la plage de recherche
  let dateFilter: { gte?: Date; lte?: Date } = {};
  let periodLabel = "Aujourd'hui";

  if (period === "today") {
    dateFilter = { gte: startOfDay(now), lte: endOfDay(now) };
    periodLabel = `Aujourd'hui (${format(now, "d MMMM yyyy", { locale: fr })})`;
  } else if (period === "week") {
    dateFilter = { gte: startOfDay(subDays(now, 7)), lte: endOfDay(now) };
    periodLabel = "Les 7 derniers jours";
  } else if (period === "month") {
    dateFilter = { gte: startOfMonth(now), lte: endOfDay(now) };
    periodLabel = `Mois en cours (${format(now, "MMMM yyyy", { locale: fr })})`;
  } else if (period === "year") {
    dateFilter = { gte: startOfYear(now), lte: endOfDay(now) };
    periodLabel = `Année ${format(now, "yyyy")}`;
  } else if (period === "custom" && (resolvedParams.startDate || resolvedParams.endDate)) {
    const start = resolvedParams.startDate ? startOfDay(parseISO(resolvedParams.startDate)) : undefined;
    const end = resolvedParams.endDate ? endOfDay(parseISO(resolvedParams.endDate)) : undefined;
    dateFilter = {
      ...(start && { gte: start }),
      ...(end && { lte: end }),
    };
    periodLabel = `Période personnalisée`;
  } else if (period === "all") {
    dateFilter = {};
    periodLabel = "Historique Global (Depuis le lancement)";
  }

  // 1. Récupération des commandes POS & Click & Collect clôturées + ventilation centrale
  const [paidOrders, breakdown] = await Promise.all([
    prisma.tableOrder.findMany({
      where: {
        restaurantId,
        status: { in: ["PAID", "COMPLETED"] },
        isNoShow: false,
        ...(dateFilter.gte || dateFilter.lte ? { createdAt: dateFilter } : {}),
      },
      include: {
        payments: true,
        diningTable: true,
        reservation: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    computeChannelRevenueBreakdown(restaurantId, {
      from: dateFilter.gte,
      to: dateFilter.lte,
    }),
  ]);

  // 2. Récupération des réservations clôturées avec montant (legacy ou directes)
  const completedReservations = await prisma.reservation.findMany({
    where: {
      restaurantId,
      status: "COMPLETED",
      ...(dateFilter.gte || dateFilter.lte ? { date: dateFilter } : {}),
    },
    orderBy: { completedAt: "desc" },
  });

  const activeTablesCount = await prisma.diningTable.count({
    where: { restaurantId, isActive: true },
  });

  // 3. Calculs des recettes par méthode de règlement
  let totalCashDZD = 0;
  let totalCardDZD = 0;

  for (const order of paidOrders) {
    if (order.payments.length === 0) {
      totalCashDZD += order.totalAmountDZD;
    } else {
      for (const payment of order.payments) {
        if (payment.method === "EDAHABIA_CIB" || payment.method === "QR_CODE") {
          totalCardDZD += payment.amountDZD;
        } else {
          totalCashDZD += payment.amountDZD;
        }
      }
    }
  }

  // Montants des réservations clôturées qui ne sont pas liées à une commande POS
  const standaloneReservations = completedReservations.filter(
    (r) => !paidOrders.some((o) => o.reservationId === r.id) && (r.billAmountDZD || 0) > 0
  );
  const standaloneReservationsRevenue = standaloneReservations.reduce(
    (sum, r) => sum + (r.billAmountDZD || 0),
    0
  );

  const unifiedEncaissements = [
    ...paidOrders.map((ord) => ({
      id: ord.id,
      date: new Date(ord.updatedAt),
      tableOrType:
        ord.diningTable?.name ??
        (ord.orderType === "DELIVERY"
          ? "Livraison"
          : ord.orderType === "TAKEAWAY"
            ? `Click & Collect${ord.pickupCode ? ` #${ord.pickupCode.replace(/^#/, "")}` : ""}`
            : "Sur place"),
      customer:
        ord.customerName ?? ord.reservation?.guestName ?? "Client passage",
      covers: ord.reservation?.covers ?? null,
      paymentMethods: ord.payments.map((p) => p.method).join(" + ") || "CASH",
      subtotalDZD: ord.subtotalDZD,
      discountDZD: ord.discountDZD,
      taxAmountDZD: ord.taxAmountDZD,
      tipDZD: ord.tipDZD,
      totalAmountDZD: ord.totalAmountDZD,
    })),
    ...standaloneReservations.map((res) => ({
      id: `res-${res.id}`,
      date: new Date(res.completedAt ?? res.updatedAt),
      tableOrType: "Sortie de table",
      customer: res.guestName,
      covers: res.covers,
      paymentMethods: "CASH",
      subtotalDZD: res.billAmountDZD || 0,
      discountDZD: 0,
      taxAmountDZD: 0,
      tipDZD: 0,
      totalAmountDZD: res.billAmountDZD || 0,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  totalCashDZD += standaloneReservationsRevenue;
  const totalRevenue = totalCashDZD + totalCardDZD;

  const totalOrdersCount =
    paidOrders.length +
    completedReservations.filter((r) => !paidOrders.some((o) => o.reservationId === r.id)).length;

  const totalCoversCount =
    completedReservations.reduce((sum, r) => sum + r.covers, 0) +
    paidOrders.filter((o) => !o.reservationId).length * 2;

  const averageTicket = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;
  const averagePerCover = totalCoversCount > 0 ? Math.round(totalRevenue / totalCoversCount) : 0;

  const existingTodayZ =
    period === "today"
      ? await prisma.dailyCashRegister.findUnique({
          where: {
            restaurantId_date: {
              restaurantId,
              date: startOfDay(now),
            },
          },
        })
      : null;

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      {/* En-tête */}
      <div className="border-b border-[var(--border)] pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Analyse Financière Globale
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] capitalize mt-1">
            {periodLabel} • {membership.restaurant.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <FinancesCsvExportButton
            restaurantName={membership.restaurant.name}
            periodLabel={periodLabel}
            rows={unifiedEncaissements.map((entry) => ({
              dateIso: format(entry.date, "yyyy-MM-dd HH:mm"),
              tableOrType: entry.tableOrType,
              customer: entry.customer,
              paymentMethods: entry.paymentMethods,
              subtotalDZD: entry.subtotalDZD,
              discountDZD: entry.discountDZD,
              taxAmountDZD: entry.taxAmountDZD,
              tipDZD: entry.tipDZD,
              totalAmountDZD: entry.totalAmountDZD,
            }))}
          />

          {period === "today" && (
            <GenerateZReportButton
              restaurantId={restaurantId}
              restaurantName={membership.restaurant.name}
              requirePaymentType={membership.restaurant.requirePaymentType}
              breakdown={breakdown}
              detailedOrders={breakdown.detailedOrders}
              initialZReport={
                existingTodayZ
                  ? {
                      id: existingTodayZ.id,
                      totalCashDZD: existingTodayZ.totalCashDZD,
                      totalCardDZD: existingTodayZ.totalCardDZD,
                      totalOrdersCount: existingTodayZ.totalOrdersCount,
                      totalCoversCount: existingTodayZ.totalCoversCount,
                      closedAt: existingTodayZ.closedAt
                        ? existingTodayZ.closedAt.toISOString()
                        : null,
                    }
                  : null
              }
            />
          )}
        </div>
      </div>

      {/* Sélecteur de période étendu */}
      <ProFinancesPeriodFilter
        currentPeriod={period}
        startDate={resolvedParams.startDate}
        endDate={resolvedParams.endDate}
      />

      {/* Ventilation par canal : Réservations / Sur place vs Click & Collect */}
      <ChannelBreakdownSection metrics={breakdown} />

      {/* Cartes KPI globales pour la période */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          membership.restaurant.requirePaymentType
            ? "lg:grid-cols-5"
            : "lg:grid-cols-3"
        } gap-4`}
      >
        <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[var(--muted-foreground)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Chiffre Global</span>
            <DollarSign className="h-5 w-5 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {totalRevenue.toLocaleString("fr-FR")} DA
          </div>
          <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
            {totalOrdersCount} addition(s) sur la période
          </p>
        </div>

        {membership.restaurant.requirePaymentType && (
          <>
            <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-[var(--muted-foreground)] mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">Espèces (Cash)</span>
                <Banknote className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="text-2xl font-black font-mono">
                {totalCashDZD.toLocaleString("fr-FR")} DA
              </div>
              <p className="text-[11px] text-[var(--muted-foreground)] mt-1">Tiroir-caisse enregistré</p>
            </div>

            <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs">
              <div className="flex items-center justify-between text-[var(--muted-foreground)] mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">CIB / Edahabia</span>
                <CreditCard className="h-5 w-5 text-blue-500" />
              </div>
              <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
                {totalCardDZD.toLocaleString("fr-FR")} DA
              </div>
              <p className="text-[11px] text-[var(--muted-foreground)] mt-1">Paiements électroniques</p>
            </div>
          </>
        )}

        <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[var(--muted-foreground)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Ticket Moyen</span>
            <Receipt className="h-5 w-5 text-purple-500" />
          </div>
          <div className="text-2xl font-black font-mono">
            {averageTicket.toLocaleString("fr-FR")} DA
          </div>
          <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
            ~{averagePerCover.toLocaleString("fr-FR")} DA / couvert
          </p>
        </div>

        <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs">
          <div className="flex items-center justify-between text-[var(--muted-foreground)] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Couverts Réglés</span>
            <Users className="h-5 w-5 text-[#D94E28]" />
          </div>
          <div className="text-2xl font-black font-mono">{totalCoversCount}</div>
          <p className="text-[11px] text-[var(--muted-foreground)] mt-1">Convives honorés</p>
        </div>
      </div>

      {/* Journal chronologique des règlements */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-base font-bold">Détail des Encaissements ({unifiedEncaissements.length})</h2>
          <span className="text-xs font-semibold text-[var(--muted-foreground)]">
            Total : {totalRevenue.toLocaleString("fr-FR")} DA
          </span>
        </div>

        {unifiedEncaissements.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--muted-foreground)]">
            Aucun encaissement enregistré pour la période demandée.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)] max-h-[500px] overflow-y-auto">
            {unifiedEncaissements.map((entry) => (
              <div
                key={entry.id}
                className="p-4 flex items-center justify-between hover:bg-[var(--input-bg)] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm">
                      {entry.tableOrType}
                    </span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      • {entry.customer}
                      {entry.covers ? ` (${entry.covers} pers.)` : ""}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    {format(entry.date, "dd/MM/yyyy à HH:mm", { locale: fr })} •{" "}
                    {entry.paymentMethods}
                  </p>
                </div>

                <div className="text-right font-mono font-black text-base text-emerald-600 dark:text-emerald-400">
                  +{entry.totalAmountDZD.toLocaleString("fr-FR")} DA
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
