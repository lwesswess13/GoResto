import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { verifyGuestAccessToken } from "@/lib/security-guards";
import Link from "next/link";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";
import { ReservationSeatedWatcher } from "@/components/shared/ReservationSeatedWatcher";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  CalendarDays,
  Clock,
  Users,
  MapPin,
  Phone,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";

interface ReservationDetailPageProps {
  params: Promise<{
    referenceCode: string;
  }>;
  searchParams: Promise<{
    token?: string;
  }>;
}

export default async function ReservationDetailPage({
  params,
  searchParams,
}: ReservationDetailPageProps) {
  const { referenceCode } = await params;
  const { token } = await searchParams;
  const session = await auth();

  const reservation = await prisma.reservation.findUnique({
    where: { referenceNumber: referenceCode },
    include: {
      table: { select: { qrToken: true } },
      assignedTables: {
        take: 1,
        select: { table: { select: { qrToken: true } } },
      },
      restaurant: {
        include: {
          commune: {
            include: { wilaya: true },
          },
        },
      },
    },
  });

  if (!reservation) {
    notFound();
  }

  const isOwner = Boolean(session?.user?.id && reservation.userId === session.user.id);
  const isAdmin =
    session?.user?.role === "ADMIN" || session?.user?.role === "SUPER_ADMIN";
  const hasValidGuestToken = Boolean(
    token &&
      reservation.guestAccessTokenHash &&
      verifyGuestAccessToken(token, reservation.guestAccessTokenHash)
  );

  if (!isOwner && !isAdmin && !hasValidGuestToken) {
    if (!session?.user?.id && !token) {
      redirect(`/login?callbackUrl=${encodeURIComponent(`/reservation/${referenceCode}`)}`);
    }
    notFound();
  }

  const { restaurant } = reservation;
  const qrToken =
    reservation.table?.qrToken ??
    reservation.assignedTables[0]?.table?.qrToken ??
    null;
  const initialMenuUrl = qrToken
    ? `/t/${qrToken}?reservationId=${encodeURIComponent(reservation.id)}`
    : `/restaurant/${restaurant.slug}#carte`;
  const formattedDate = format(new Date(reservation.date), "EEEE d MMMM yyyy", {
    locale: fr,
  });

  return (
    <div className="min-h-screen bg-[#FFF8F0] text-[#242424] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <GoRestoLogo size="sm" />
          </div>
          <div className="inline-flex p-3 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#242424] tracking-tight">
            Réservation Confirmée
          </h1>
          <p className="text-xs text-[#777777]">
            Présentez cette référence lors de votre arrivée chez {restaurant.name}.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-border">
            <div>
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Numéro de référence
              </span>
              <span className="text-xl font-bold font-mono text-[#D94E28]">
                {reservation.referenceNumber}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              {reservation.status}
            </span>
          </div>

          <ReservationSeatedWatcher
            referenceNumber={reservation.referenceNumber}
            reservationId={reservation.id}
            initialStatus={reservation.status}
            initialMenuUrl={initialMenuUrl}
            guestToken={hasValidGuestToken ? token : undefined}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl border border-border">
              <CalendarDays className="h-4 w-4 text-[#D94E28] shrink-0 mt-0.5" />
              <div>
                <span className="text-muted-foreground block">Date</span>
                <span className="font-bold text-foreground capitalize">
                  {formattedDate}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl border border-border">
              <Clock className="h-4 w-4 text-[#D94E28] shrink-0 mt-0.5" />
              <div>
                <span className="text-muted-foreground block">Heure</span>
                <span className="font-bold text-foreground">
                  {reservation.time}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl border border-border">
              <Users className="h-4 w-4 text-[#D94E28] shrink-0 mt-0.5" />
              <div>
                <span className="text-muted-foreground block">Nombre de convives</span>
                <span className="font-bold text-foreground">
                  {reservation.covers} personnes
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl border border-border">
              <UtensilsCrossed className="h-4 w-4 text-[#D94E28] shrink-0 mt-0.5" />
              <div>
                <span className="text-muted-foreground block">Établissement</span>
                <span className="font-bold text-foreground">
                  {restaurant.name}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#D94E28] shrink-0" />
              <span>
                {restaurant.address}, {restaurant.commune.nameFr} (
                {restaurant.commune.wilaya.nameFr})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span>Téléphone du restaurant : {restaurant.phone}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-4 pt-2">
          <Link
            href={`/restaurant/${restaurant.slug}`}
            className="px-5 py-2.5 bg-card border border-border hover:bg-muted text-xs font-semibold rounded-xl text-foreground transition-colors"
          >
            Retour au restaurant
          </Link>
          <Link
            href="/account/reservations"
            className="px-5 py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Mes réservations
          </Link>
        </div>
      </div>
    </div>
  );
}
