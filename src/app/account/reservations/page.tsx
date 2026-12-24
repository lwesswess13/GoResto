import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { PostMealReviewModal } from "@/components/reviews/PostMealReviewModal";
import { CustomerReservationActions } from "@/components/shared/CustomerReservationActions";
import {
  Calendar,
  Clock,
  Users,
  MapPin,
  QrCode,
  CheckCircle2,
  ShieldCheck,
  Star,
  UtensilsCrossed,
  ArrowRight,
} from "lucide-react";

const STATUS_BADGES: Record<
  string,
  { label: string; className: string }
> = {
  PENDING: {
    label: "En attente de confirmation",
    className: "bg-amber-500/10 text-amber-600 border-amber-500/30",
  },
  CONFIRMED: {
    label: "Confirmée",
    className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30",
  },
  SEATED: {
    label: "En salle (Service en cours)",
    className: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  },
  COMPLETED: {
    label: "Repas honoré & terminé",
    className: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent",
  },
  CANCELLED_BY_CUSTOMER: {
    label: "Annulée par vous",
    className: "bg-rose-500/10 text-rose-600 border-rose-500/30",
  },
  CANCELLED_BY_RESTAURANT: {
    label: "Annulée par le restaurant",
    className: "bg-rose-500/10 text-rose-600 border-rose-500/30",
  },
  NO_SHOW: {
    label: "Absence non annulée (No-Show)",
    className: "bg-rose-600 text-white border-transparent",
  },
  REJECTED: {
    label: "Refusée",
    className: "bg-zinc-500/10 text-zinc-500 border-zinc-500/30",
  },
};

export default async function AccountReservationsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/reservations");
  }

  const reservations = await prisma.reservation.findMany({
    where: {
      userId: session.user.id,
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      restaurant: {
        include: {
          commune: true,
          photos: {
            where: { isCover: true },
            take: 1,
          },
        },
      },
      table: true,
      review: true,
    },
  });

  const completedPendingReviewCount = reservations.filter(
    (r) => r.status === "COMPLETED" && !r.review
  ).length;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* En-tête */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Mes Réservations & Avis Certifiés
            </h1>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Retrouvez vos Pass QR de table et évaluez les restaurants où vous avez dîné.
            </p>
          </div>

          <Link
            href="/restaurants"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs shadow-xs transition-colors"
          >
            <UtensilsCrossed className="h-4 w-4" />
            Explorer les tables d&apos;Alger
          </Link>
        </div>

        {/* Bannière d'invitation si des repas COMPLETED n'ont pas encore d'avis */}
        {completedPendingReviewCount > 0 && (
          <div className="p-5 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                {completedPendingReviewCount}{" "}
                {completedPendingReviewCount > 1
                  ? "repas honorés éligibles à un avis certifié"
                  : "repas honoré éligible à un avis certifié"}
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                Votre retour aide toute la communauté algérienne à choisir les meilleures tables d&apos;Alger.
              </p>
            </div>
          </div>
        )}

        {/* Liste des réservations */}
        {reservations.length === 0 ? (
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-12 text-center space-y-4">
            <Calendar className="h-10 w-10 text-[#D94E28] mx-auto" />
            <div className="space-y-1">
              <h2 className="text-base font-bold">
                Vous n&apos;avez pas encore de réservation
              </h2>
              <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                Découvrez nos restaurants partenaires à Hydra, Sidi Yahia, Ain Benian, Val d&apos;Hydra et Alger-Centre.
              </p>
            </div>
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D94E28] text-white font-bold text-xs"
            >
              Réserver ma première table
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {reservations.map((res) => {
              const badge = STATUS_BADGES[res.status] || {
                label: res.status,
                className: "bg-zinc-200 text-zinc-800",
              };
              const formattedDate = new Date(res.date).toLocaleDateString(
                "fr-DZ",
                {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }
              );
              const coverUrl = res.restaurant.photos[0]?.url;

              return (
                <div
                  key={res.id}
                  className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row gap-5 justify-between"
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    {coverUrl && (
                      <Link
                        href={`/restaurant/${res.restaurant.slug}`}
                        className="h-28 w-full sm:w-36 rounded-2xl overflow-hidden shrink-0 border border-[var(--border)]"
                      >
                        <img
                          src={coverUrl}
                          alt={res.restaurant.name}
                          className="h-full w-full object-cover hover:scale-105 transition-transform"
                        />
                      </Link>
                    )}

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-xs font-bold text-[var(--muted-foreground)]">
                          Réf: {res.referenceNumber}
                        </span>
                      </div>

                      <Link
                        href={`/restaurant/${res.restaurant.slug}`}
                        className="text-lg font-extrabold hover:text-[#D94E28] transition-colors block"
                      >
                        {res.restaurant.name}
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted-foreground)]">
                        <span className="flex items-center gap-1 font-medium">
                          <Calendar className="h-3.5 w-3.5 text-[#D94E28]" />
                          {formattedDate}
                        </span>
                        <span className="flex items-center gap-1 font-mono font-bold text-[var(--foreground)]">
                          <Clock className="h-3.5 w-3.5 text-[#D94E28]" />
                          {res.time}
                        </span>
                        <span className="flex items-center gap-1 font-semibold">
                          <Users className="h-3.5 w-3.5 text-[#D94E28]" />
                          {res.covers} {res.covers > 1 ? "couverts" : "couvert"}
                        </span>
                        {res.table && (
                          <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-mono text-[11px]">
                            Table {res.table.name}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#D94E28]" />
                        {res.restaurant.address},{" "}
                        {res.restaurant.neighborhood || res.restaurant.commune.nameFr}
                      </p>

                      {res.billAmountDZD && (
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          Addition clôturée :{" "}
                          {res.billAmountDZD.toLocaleString("fr-DZ")} DA
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Colonne d'actions : Pass QR ou Déclencheur PostMealReviewModal */}
                  <div className="flex flex-col justify-between items-start md:items-end gap-3 border-t md:border-t-0 pt-4 md:pt-0 border-[var(--border)]">
                    <Link
                      href={`/reservation/${res.referenceNumber}/pass`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-bold transition-colors"
                    >
                      <QrCode className="h-4 w-4 text-[#D94E28]" />
                      Pass Digital & Suivi
                    </Link>

                    {(res.status === "PENDING" || res.status === "CONFIRMED") && (
                      <CustomerReservationActions
                        reservationId={res.id}
                        initialCovers={res.covers}
                        initialSpecialRequests={res.specialRequests}
                      />
                    )}

                    {res.status === "COMPLETED" && !res.review && (
                      <PostMealReviewModal
                        reservationId={res.id}
                        referenceNumber={res.referenceNumber}
                        restaurantName={res.restaurant.name}
                        reservationDateFormatted={formattedDate}
                        covers={res.covers}
                        billAmountDZD={res.billAmountDZD}
                      />
                    )}

                    {res.review && (
                      <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-right space-y-1">
                        <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Avis certifié publié
                        </div>
                        <div className="flex items-center md:justify-end gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= res.review!.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-zinc-300"
                              }`}
                            />
                          ))}
                          <span className="text-xs font-black ml-1">
                            {res.review.rating}/5
                          </span>
                        </div>
                      </div>
                    )}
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
