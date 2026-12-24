import React from "react";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { verifyGuestAccessToken } from "@/lib/security-guards";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";
import { MysteryBillScratchCard } from "@/components/gamification/MysteryBillScratchCard";
import {
  Utensils,
  Calendar,
  Clock,
  Users,
  MapPin,
  Receipt,
  CheckCircle2,
  ChefHat,
  Sparkles,
} from "lucide-react";

interface ReservationPassPageProps {
  params: Promise<{ referenceCode: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function ReservationDigitalPassPage({
  params,
  searchParams,
}: ReservationPassPageProps) {
  const { referenceCode } = await params;
  const { token } = await searchParams;
  const session = await auth();

  const reservation = await prisma.reservation.findUnique({
    where: { referenceNumber: referenceCode },
    include: {
      restaurant: {
        include: { commune: true },
      },
      table: true,
      orders: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          items: {
            include: { menuItem: true },
            orderBy: { createdAt: "asc" },
          },
          payments: true,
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
      redirect(`/login?callbackUrl=${encodeURIComponent(`/reservation/${referenceCode}/pass`)}`);
    }
    notFound();
  }

  const activeOrder = reservation.orders[0] || null;
  const totalPaidDZD = activeOrder
    ? activeOrder.payments.reduce((sum, p) => sum + p.amountDZD, 0)
    : 0;
  const remainingDZD = activeOrder
    ? Math.max(0, activeOrder.totalAmountDZD - totalPaidDZD)
    : 0;

  const passUrl = `${process.env.AUTH_URL || "http://localhost:3000"}/reservation/${reservation.referenceNumber}/pass`;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-10 px-4">
      <div className="max-w-md mx-auto space-y-6">
        {/* Carte Pass Digital */}
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] overflow-hidden shadow-lg">
          <div className="bg-[var(--card)] border-b border-[var(--border)] px-6 py-3 flex items-center justify-between">
            <GoRestoLogo size="sm" />
            <span className="text-[11px] font-mono font-semibold text-[var(--muted-foreground)]">
              {reservation.referenceNumber}
            </span>
          </div>
          {/* Bandeau Supérieur */}
          <div className="bg-[#D94E28] text-white p-6 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              Pass Table Digital GoResto
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              {reservation.restaurant.name}
            </h1>
            <p className="text-xs opacity-90 flex items-center justify-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {reservation.restaurant.address},{" "}
              {reservation.restaurant.commune.nameFr}
            </p>
          </div>

          {/* Vrai QR Code généré via QRCodeSVG */}
          <div className="p-6 flex flex-col items-center border-b border-dashed border-[var(--border)] space-y-3">
            <div className="p-4 rounded-3xl bg-white border-2 border-zinc-200 shadow-md flex flex-col items-center">
              <QRCodeSVG
                value={passUrl}
                size={140}
                level="H"
                includeMargin={false}
              />
              <span className="font-mono font-black text-sm tracking-widest text-zinc-900 mt-3">
                {reservation.referenceNumber}
              </span>
            </div>

            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Statut : {reservation.status}
            </span>
          </div>

          {/* Détails du Convive & Table assignée */}
          <div className="p-6 grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)]">
              <span className="text-[var(--muted-foreground)] block">Client</span>
              <strong className="text-sm font-extrabold block mt-0.5">
                {reservation.guestName}
              </strong>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)]">
              <span className="text-[var(--muted-foreground)] block">
                Table assignée
              </span>
              <strong className="text-sm font-extrabold text-[#D94E28] block mt-0.5">
                {reservation.table ? reservation.table.name : "Attribution à l'accueil"}
              </strong>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#D94E28]" />
              <div>
                <span className="text-[var(--muted-foreground)] block">Date</span>
                <strong className="font-bold capitalize">
                  {format(new Date(reservation.date), "d MMM yyyy", { locale: fr })}
                </strong>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#D94E28]" />
              <div>
                <span className="text-[var(--muted-foreground)] block">
                  Heure & Couverts
                </span>
                <strong className="font-bold">
                  {reservation.time} • {reservation.covers} pers.
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Addition en Direct */}
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-[#D94E28]" />
              <h2 className="font-extrabold text-base">
                Votre Addition en Direct
              </h2>
            </div>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              Synchronisé
            </span>
          </div>

          {!activeOrder || activeOrder.items.length === 0 ? (
            <div className="py-6 text-center space-y-2 text-xs text-[var(--muted-foreground)]">
              <Utensils className="h-7 w-7 mx-auto opacity-50" />
              <p>
                Aucun article commandé pour l&apos;instant. Dès que votre serveur
                enregistre vos plats, ils s&apos;affichent ici en temps réel.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="divide-y divide-[var(--border)]">
                {activeOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-extrabold text-sm">
                        {item.quantity}x {item.menuItem.nameFr}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                        <ChefHat className="h-3.5 w-3.5" />
                        <span>
                          {item.status === "SERVED"
                            ? "Servi à table"
                            : item.status === "READY"
                            ? "Prêt à servir"
                            : "En préparation cuisine"}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono font-extrabold text-sm">
                      {(item.unitPriceDZD * item.quantity).toLocaleString("fr-FR")}{" "}
                      DA
                    </span>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--muted-foreground)]">
                    Total commandé :
                  </span>
                  <span className="font-mono font-bold">
                    {activeOrder.totalAmountDZD.toLocaleString("fr-FR")} DA
                  </span>
                </div>

                {totalPaidDZD > 0 && (
                  <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                    <span>Déjà réglé :</span>
                    <span className="font-mono">
                      -{totalPaidDZD.toLocaleString("fr-FR")} DA
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black pt-2 border-t border-[var(--border)]">
                  <span>Reste à payer :</span>
                  <span className="font-mono text-[#D94E28]">
                    {remainingDZD.toLocaleString("fr-FR")} DA
                  </span>
                </div>
              </div>

              {remainingDZD === 0 && activeOrder.totalAmountDZD > 0 && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-extrabold flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Addition réglée. Merci de votre visite !</span>
                </div>
              )}
            </div>
          )}
        </div>

        {reservation.status === "COMPLETED" && (
          <MysteryBillScratchCard
            referenceNumber={reservation.referenceNumber}
            initialRewardLabel={reservation.mysteryRewardLabel}
          />
        )}

        <div className="text-center">
          <Link
            href={`/restaurant/${reservation.restaurant.slug}`}
            className="text-xs font-bold text-[var(--muted-foreground)] hover:text-[#D94E28] transition-colors inline-flex items-center gap-1.5"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Voir la carte complète du restaurant</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
