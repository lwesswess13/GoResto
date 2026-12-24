import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { QRCodeSVG } from "qrcode.react";
import {
  Award,
  Sparkles,
  History,
  TrendingUp,
  Gift,
  UtensilsCrossed,
  ShieldCheck,
} from "lucide-react";
import { ClubDzExperience } from "@/components/gamification/ClubDzExperience";

const TIER_STYLES: Record<
  "BRONZE" | "ARGENT" | "OR",
  { badge: string; gradient: string; nextThreshold: number; nextLabel: string }
> = {
  BRONZE: {
    badge: "bg-amber-700/20 text-amber-500 border-amber-600/30",
    gradient: "from-zinc-900 via-stone-900 to-amber-950",
    nextThreshold: 500,
    nextLabel: "ARGENT",
  },
  ARGENT: {
    badge: "bg-slate-300/20 text-slate-200 border-slate-300/40",
    gradient: "from-slate-900 via-zinc-800 to-slate-900",
    nextThreshold: 1500,
    nextLabel: "OR",
  },
  OR: {
    badge: "bg-amber-400/20 text-amber-300 border-amber-400/40",
    gradient: "from-amber-950 via-yellow-900 to-zinc-900",
    nextThreshold: 1500,
    nextLabel: "Statut Maximum",
  },
};

export default async function AccountLoyaltyPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/loyalty");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true },
  });

  if (!dbUser) {
    redirect("/login?callbackUrl=/account/loyalty");
  }

  let loyaltyPass = await prisma.loyaltyPass.findUnique({
    where: { userId: dbUser.id },
    include: {
      user: true,
      history: {
        include: {
          restaurant: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!loyaltyPass) {
    try {
      loyaltyPass = await prisma.loyaltyPass.create({
        data: {
          userId: dbUser.id,
          qrCodeToken: `GR-PASS-${dbUser.id.slice(0, 8).toUpperCase()}`,
          pointsBalance: 0,
          tierStatus: "BRONZE",
        },
        include: {
          user: true,
          history: {
            include: {
              restaurant: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });
    } catch {
      loyaltyPass = await prisma.loyaltyPass.findUnique({
        where: { userId: dbUser.id },
        include: {
          user: true,
          history: {
            include: {
              restaurant: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });
    }
  }

  if (!loyaltyPass) {
    redirect("/login?callbackUrl=/account/loyalty");
  }

  const tierInfo = TIER_STYLES[loyaltyPass.tierStatus] || TIER_STYLES.BRONZE;
  const progressPercent =
    loyaltyPass.tierStatus === "OR"
      ? 100
      : Math.min(
          100,
          Math.round((loyaltyPass.pointsBalance / tierInfo.nextThreshold) * 100)
        );

  const rewardValueDZD = Math.floor(loyaltyPass.pointsBalance / 100) * 500;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* En-tête */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
              <Award className="h-7 w-7 text-[#D94E28]" />
              Mon Pass Fidélité GoResto
            </h1>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Cumulez 1 point par tranche de 100 DA dépensés dans tous les restaurants partenaires d&apos;Algérie.
            </p>
          </div>

          <Link
            href="/restaurants"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs shadow-xs transition-colors"
          >
            <UtensilsCrossed className="h-4 w-4" />
            Réserver une table
          </Link>
        </div>

        {/* Carte Pass Fidélité Digitale */}
        <div
          className={`rounded-3xl bg-gradient-to-br ${tierInfo.gradient} text-white p-6 sm:p-8 shadow-2xl border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center`}
        >
          <div className="md:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-white/80">
                <Sparkles className="h-4 w-4 text-amber-400" />
                GoResto Algérie • Club Privilège
              </span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase border ${tierInfo.badge}`}
              >
                Statut {loyaltyPass.tierStatus}
              </span>
            </div>

            <div>
              <p className="text-xs text-white/70 uppercase tracking-wider">
                Titulaire du Pass
              </p>
              <h2 className="text-2xl font-black tracking-tight">
                {loyaltyPass.user.name || "Client Vérifié GoResto"}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs">
                <span className="text-[11px] text-white/70 block">
                  Solde actuel
                </span>
                <span className="text-2xl font-black font-mono text-amber-400">
                  {loyaltyPass.pointsBalance} pts
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs">
                <span className="text-[11px] text-white/70 block">
                  Remise disponible
                </span>
                <span className="text-xl font-black font-mono text-emerald-400">
                  {rewardValueDZD.toLocaleString("fr-DZ")} DA
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs col-span-2 sm:col-span-1">
                <span className="text-[11px] text-white/70 block">
                  Repas honorés
                </span>
                <span className="text-xl font-black font-mono">
                  {loyaltyPass.visitsCount} visites
                </span>
              </div>
            </div>

            {/* Progression palier */}
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs font-semibold text-white/80">
                <span>Progression palier {tierInfo.nextLabel}</span>
                <span className="font-mono">{progressPercent}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Vrai QR Code généré via QRCodeSVG */}
          <div className="md:col-span-4 flex flex-col items-center justify-center bg-white text-zinc-900 rounded-3xl p-5 shadow-2xl space-y-3">
            <div className="p-2 bg-white rounded-2xl">
              <QRCodeSVG
                value={loyaltyPass.qrCodeToken}
                size={140}
                level="H"
                includeMargin={false}
              />
            </div>
            <span className="font-mono text-xs font-black tracking-wider text-zinc-900">
              {loyaltyPass.qrCodeToken}
            </span>
            <span className="text-[10px] text-zinc-500 text-center font-medium">
              Présentez ce QR code au serveur lors de l&apos;addition
            </span>
          </div>
        </div>

        {/* Avantages par palier */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-3xl bg-[var(--card)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-600">
              <ShieldCheck className="h-4 w-4" />
              Palier BRONZE (Dès 0 pt)
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              1 point gagné par tranche de 100 DA sur chaque addition honorée.
            </p>
          </div>

          <div className="p-5 rounded-3xl bg-[var(--card)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-500">
              <TrendingUp className="h-4 w-4" />
              Palier ARGENT (Dès 500 pts)
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              Priorité sur les réservations en terrasse et thé/pâtisserie offerts.
            </p>
          </div>

          <div className="p-5 rounded-3xl bg-[var(--card)] border border-[var(--border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-500">
              <Gift className="h-4 w-4" />
              Palier OR (Dès 1500 pts)
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              Accès Salon VIP et bons de réduction immédiats en Dinars Algériens.
            </p>
          </div>
        </div>

        {/* Expériences & Jeux Club DZ */}
        <section className="space-y-4 pt-2">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#D94E28]" />
              Club DZ — Jeux &amp; Découvertes
            </h2>
          </div>
          <ClubDzExperience userId={dbUser.id} />
        </section>

        {/* Historique des points */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-xs">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <History className="h-5 w-5 text-[#D94E28]" />
            Historique de vos Points
          </h3>

          {loyaltyPass.history.length === 0 ? (
            <p className="text-xs text-[var(--muted-foreground)] py-6 text-center">
              Aucune transaction de fidélité pour le moment. Vos points seront crédités automatiquement dès la clôture de votre prochaine addition.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {loyaltyPass.history.map((entry) => (
                <div
                  key={entry.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--foreground)]">
                      {entry.reason}
                    </p>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {entry.restaurant ? `${entry.restaurant.name} • ` : ""}
                      {new Date(entry.createdAt).toLocaleDateString("fr-DZ", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <span
                    className={`font-mono font-black text-sm ${
                      entry.pointsDelta >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-500"
                    }`}
                  >
                    {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta}{" "}
                    pts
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
