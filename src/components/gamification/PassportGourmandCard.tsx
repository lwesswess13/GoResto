"use client";

import { useState, useTransition } from "react";
import { Award, Stamp, RefreshCw, ShieldCheck } from "lucide-react";
import { syncMyPassportAction } from "@/modules/gamification/actions";
import { playStampSound, playVictoryChime, triggerHaptic } from "@/lib/gamification-audio";

export interface PassportData {
  id: string;
  explorationRank: string;
  stampsCount: number;
  stamps: Array<{
    id: string;
    communeName: string;
    wilayaCode: string;
    visitedAt: string;
  }>;
  unlockedBadges: Array<{
    id: string;
    badgeCode: string;
    awardedAt: string;
  }>;
}

interface PassportGourmandCardProps {
  isAuthenticated: boolean;
  initialPassport: PassportData | null;
}

const BADGE_CATALOG: Record<string, { title: string; desc: string; icon: string }> = {
  CHASSEUR_BOUREK: {
    title: "Chasseur de Bourek",
    desc: "3 repas honorés sur GoResto",
    icon: "🥟",
  },
  NOCTAMBULE_ALGER: {
    title: "Noctambule d'Alger",
    desc: "Repas honoré après 22h",
    icon: "🌙",
  },
  AMBASSADEUR_DZ: {
    title: "L'Ambassadeur",
    desc: "5 quartiers différents explorés",
    icon: "🧭",
  },
};

const RANK_TARGETS = [
  { key: "NOVICE", label: "Novice", min: 0 },
  { key: "EXPLORATEUR", label: "Explorateur", min: 2 },
  { key: "GOURMET", label: "Gourmet", min: 6 },
  { key: "CRITIQUE_OR", label: "Critique Étoilé GoResto", min: 12 },
];

export function PassportGourmandCard({
  isAuthenticated,
  initialPassport,
}: PassportGourmandCardProps) {
  const [passport, setPassport] = useState<PassportData | null>(initialPassport);
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const stampsCount = passport?.stampsCount ?? 0;
  const progressPct = Math.min(100, Math.round((stampsCount / 12) * 100));
  const currentRankObj =
    RANK_TARGETS.slice().reverse().find((r) => stampsCount >= r.min) ?? RANK_TARGETS[0];

  const handleSync = () => {
    setMsg(null);
    startTransition(async () => {
      const res = await syncMyPassportAction();
      if (!res.success) {
        setMsg(res.error);
        return;
      }
      playStampSound();
      triggerHaptic([20, 30]);
      if (res.data.unlockedBadges.length > (passport?.unlockedBadges.length ?? 0)) {
        playVictoryChime();
      }
      setPassport({
        id: res.data.id,
        explorationRank: res.data.explorationRank,
        stampsCount: res.data.stampsCount,
        stamps: res.data.stamps.map((s) => ({
          id: s.id,
          communeName: s.communeName,
          wilayaCode: s.wilayaCode,
          visitedAt: s.visitedAt.toISOString(),
        })),
        unlockedBadges: res.data.unlockedBadges.map((b) => ({
          id: b.id,
          badgeCode: b.badgeCode,
          awardedAt: b.awardedAt.toISOString(),
        })),
      });
      setMsg("Passeport synchronisé avec vos visites honorées !");
    });
  };

  return (
    <section className="rounded-3xl border-2 border-amber-500/35 bg-[#121212] text-[#FFF8F0] p-6 sm:p-8 shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
            <Award className="h-4 w-4" />
            République Algérienne des Gourmets
          </span>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
            Passeport Gourmand DZ
          </h2>
          <p className="text-xs text-zinc-400">
            Collectionnez les tampons de communes et débloquez le rang Critique Étoilé GoResto.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            disabled={isPending}
            onClick={handleSync}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#121212] text-xs font-black cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
            {isPending ? "Tamponnage..." : "Tamponner mes visites"}
          </button>
        ) : (
          <a
            href="/login?callbackUrl=/decouvrir"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold shrink-0"
          >
            Ouvrir mon passeport
          </a>
        )}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300 font-semibold">
          {msg}
        </div>
      )}

      {/* Barre de progression vers Critique Étoilé */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-amber-400 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            Rang actuel : {currentRankObj.label}
          </span>
          <span className="font-mono text-zinc-400">
            {stampsCount} / 12 tampons
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#D94E28] via-amber-500 to-amber-300 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Tampons à l'encre rouge */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Stamp className="h-3.5 w-3.5 text-[#D94E28]" />
          Tampons de Wilayas &amp; Quartiers
        </h3>
        {!passport || passport.stamps.length === 0 ? (
          <div className="p-5 rounded-2xl border border-dashed border-zinc-800 text-xs text-zinc-400 text-center">
            Aucun tampon encré pour le moment. Honorez votre première réservation pour marquer votre passeport !
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {passport.stamps.map((stamp) => (
              <div
                key={stamp.id}
                className="px-3.5 py-2.5 rounded-full border-2 border-[#D94E28] text-[#D94E28] bg-[#D94E28]/10 -rotate-2 shadow-xs text-center"
              >
                <div className="text-[10px] font-mono font-bold uppercase">
                  WILAYA {stamp.wilayaCode}
                </div>
                <div className="text-xs font-black tracking-wide uppercase">
                  {stamp.communeName}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Badges déblocables */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Badges de Statut
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.entries(BADGE_CATALOG).map(([code, meta]) => {
            const unlocked = passport?.unlockedBadges.some((b) => b.badgeCode === code);
            return (
              <div
                key={code}
                className={`p-3.5 rounded-2xl border text-xs transition-all ${
                  unlocked
                    ? "border-amber-500/50 bg-amber-500/10 text-[#FFF8F0]"
                    : "border-zinc-800 bg-zinc-900/60 text-zinc-500 opacity-65"
                }`}
              >
                <div className="text-lg mb-1">{meta.icon}</div>
                <div className="font-extrabold">{meta.title}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{meta.desc}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
