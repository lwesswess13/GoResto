import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format, parseISO, startOfDay, endOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { Prisma, ReservationStatus } from "@prisma/client";
import { LiveStatusButton } from "@/components/shared/LiveStatusButton";
import { ReliabilityScoreBadge } from "@/components/pro/ReliabilityScoreBadge";
import { SmartOverbookingCard } from "@/components/pro/SmartOverbookingCard";
import { AiCoachCard } from "@/components/pro/AiCoachCard";
import {
  batchComputeReliabilityProfiles,
  getProNoShowInsights,
} from "@/modules/pro/no-show-actions";
import { buildReservationWhatsAppUrl } from "@/lib/whatsapp";
import Link from "next/link";
import {
  CalendarDays,
  Phone,
  MessageSquare,
  AlertCircle,
  Users,
  Search,
  Filter,
} from "lucide-react";

interface ProReservationsPageProps {
  searchParams: Promise<{
    date?: string;
    status?: string;
    filter?: string;
    query?: string;
  }>;
}

export default async function ProReservationsPage({ searchParams }: ProReservationsPageProps) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/reservations");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership) {
    return (
      <div className="p-8 text-center max-w-lg mx-auto bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs mt-12 text-[var(--foreground)]">
        <AlertCircle className="h-10 w-10 text-[#D94E28] mx-auto mb-3" />
        <h2 className="text-xl font-bold mb-2">Aucun établissement rattaché</h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Votre compte n&apos;est lié à aucun restaurant actif.
        </p>
      </div>
    );
  }

  const resolvedParams = await searchParams;
  const timeFilter = resolvedParams.filter || "all";
  const targetStatusStr = resolvedParams.status || "ALL";
  const searchQuery = resolvedParams.query?.trim().toLowerCase() || "";
  const specificDate = resolvedParams.date;

  const now = new Date();
  const whereClause: Prisma.ReservationWhereInput = {
    restaurantId: membership.restaurantId,
  };

  // Filtrage par plage temporelle
  if (specificDate) {
    const queryDate = parseISO(specificDate);
    whereClause.date = {
      gte: startOfDay(queryDate),
      lte: endOfDay(queryDate),
    };
  } else if (timeFilter === "upcoming") {
    whereClause.date = { gte: startOfDay(now) };
  } else if (timeFilter === "today") {
    whereClause.date = { gte: startOfDay(now), lte: endOfDay(now) };
  } else if (timeFilter === "past") {
    whereClause.date = { lt: startOfDay(now) };
  }

  // Filtrage par statut
  if (targetStatusStr !== "ALL" && Object.values(ReservationStatus).includes(targetStatusStr as ReservationStatus)) {
    whereClause.status = targetStatusStr as ReservationStatus;
  }

  // Filtrage par recherche texte
  if (searchQuery) {
    whereClause.OR = [
      { guestName: { contains: searchQuery, mode: "insensitive" } },
      { guestPhone: { contains: searchQuery } },
      { referenceNumber: { contains: searchQuery, mode: "insensitive" } },
    ];
  }

  const reservations = await prisma.reservation.findMany({
    where: whereClause,
    include: { table: true },
    orderBy: [
      { date: timeFilter === "past" ? "desc" : "asc" },
      { time: "asc" },
    ],
  });

  // Calcul groupé du GoResto Reliability Score + insights Smart Overbooking
  const [reliabilityProfiles, noShowInsights] = await Promise.all([
    batchComputeReliabilityProfiles(reservations.map((r) => r.guestPhone)),
    getProNoShowInsights(membership.restaurantId),
  ]);

  const reservationsWithHistory = reservations.map((res) => ({
    ...res,
    reliability: reliabilityProfiles[res.guestPhone],
  }));

  const totalCovers = reservations.reduce((acc, r) => acc + r.covers, 0);

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      {/* En-tête */}
      <div className="border-b border-[var(--border)] pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <CalendarDays className="h-7 w-7 text-[#D94E28]" />
            <span>Cahier Global des Réservations</span>
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            {membership.restaurant.name} • Consultation de toutes les réservations passées, en cours et à venir.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#D94E28]/10 border border-[#D94E28]/20 px-3.5 py-1.5 rounded-xl self-start sm:self-auto text-xs font-bold text-[#D94E28]">
          <Users className="h-4 w-4" />
          <span>{totalCovers} couverts cumulés</span>
        </div>
      </div>

      {/* Barre de recherche et filtres de temps */}
      <div className="bg-[var(--card)] border border-[var(--border)] p-4 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Raccourcis temporels */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href="/pro/reservations?filter=all"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                timeFilter === "all" && !specificDate
                  ? "bg-[#D94E28] text-white shadow-xs"
                  : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              Toutes les réservations
            </Link>

            <Link
              href="/pro/reservations?filter=upcoming"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                timeFilter === "upcoming"
                  ? "bg-[#D94E28] text-white shadow-xs"
                  : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              À venir (Futures)
            </Link>

            <Link
              href="/pro/reservations?filter=today"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                timeFilter === "today"
                  ? "bg-[#D94E28] text-white shadow-xs"
                  : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              Aujourd&apos;hui
            </Link>

            <Link
              href="/pro/reservations?filter=past"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                timeFilter === "past"
                  ? "bg-[#D94E28] text-white shadow-xs"
                  : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              Historique passé
            </Link>
          </div>

          {/* Formulaire de recherche textuelle */}
          <form method="GET" action="/pro/reservations" className="flex items-center gap-2">
            <input type="hidden" name="filter" value={timeFilter} />
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[var(--muted-foreground)] absolute left-3 top-2.5" />
              <input
                type="text"
                name="query"
                defaultValue={searchQuery}
                placeholder="Nom, téléphone, réf..."
                className="pl-8 pr-3 py-1.5 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-xs font-semibold focus:outline-none focus:border-[#D94E28]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 bg-[#D94E28] text-white rounded-xl text-xs font-bold hover:bg-[#B83D1B] transition-colors"
            >
              Filtrer
            </button>
          </form>
        </div>
      </div>

      {/* Module Smart Overbooking & Prévention No-Show */}
      <SmartOverbookingCard
        restaurantId={membership.restaurantId}
        initialEnabled={membership.restaurant.smartOverbookingEnabled}
        initialMaxPercent={membership.restaurant.smartOverbookingMaxPercent}
        report={noShowInsights}
      />

      {/* Assistant d'optimisation IA */}
      <AiCoachCard restaurantId={membership.restaurantId} />

      {/* Liste des réservations correspondantes */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-sm font-bold">
            Résultats ({reservationsWithHistory.length})
          </h2>
        </div>

        {reservationsWithHistory.length === 0 ? (
          <div className="p-12 text-center text-[var(--muted-foreground)] text-xs">
            Aucune réservation ne correspond aux critères sélectionnés.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {reservationsWithHistory.map((item) => {
              const formattedDate = format(new Date(item.date), "EEEE d MMMM yyyy", { locale: fr });

              return (
                <div
                  key={item.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--input-bg)] transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2.5 py-1 bg-[#D94E28]/10 text-[#D94E28] font-bold text-xs rounded-xl">
                        {item.time}
                      </span>
                      <span className="font-bold text-sm">{item.guestName}</span>
                      <span className="text-xs text-[var(--muted-foreground)]">
                        ({item.covers} pers.)
                      </span>

                      {item.reliability && (
                        <ReliabilityScoreBadge profile={item.reliability} />
                      )}

                      {item.table && (
                        <span className="px-2 py-0.5 rounded-lg bg-[var(--input-bg)] border border-[var(--border)] text-[11px] font-medium">
                          Table : {item.table.name}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)] font-mono">
                      <span className="capitalize">{formattedDate}</span>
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

                  <div className="shrink-0 flex flex-wrap items-center gap-2">
                    <a
                      href={buildReservationWhatsAppUrl({
                        guestPhone: item.guestPhone,
                        guestName: item.guestName,
                        restaurantName: membership.restaurant.name,
                        dateLabel: formattedDate,
                        time: item.time,
                        covers: item.covers,
                        referenceNumber: item.referenceNumber,
                        status: item.status,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={
                        item.status === "COMPLETED"
                          ? "Envoyer l'invitation d'avis certifié sur WhatsApp"
                          : "Envoyer le Pass QR et la confirmation sur WhatsApp"
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {item.status === "COMPLETED" ? "Avis WhatsApp" : "WhatsApp"}
                    </a>

                    <LiveStatusButton
                      reservationId={item.id}
                      initialStatus={item.status}
                      guestName={item.guestName}
                      requireBillAmount={membership.restaurant.requireBillAmountOnExit}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
