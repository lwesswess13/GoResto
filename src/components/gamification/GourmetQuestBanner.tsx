"use client";

import Link from "next/link";
import { Flame, ArrowRight } from "lucide-react";

interface GourmetQuestBannerProps {
  completedThisWeek: number;
}

export function GourmetQuestBanner({ completedThisWeek }: GourmetQuestBannerProps) {
  const goal = 1;
  const done = completedThisWeek >= goal;
  const pct = Math.min(100, Math.round((completedThisWeek / goal) * 100));

  return (
    <section className="rounded-3xl border border-amber-500/35 bg-gradient-to-r from-[#D94E28] via-[#B83D1B] to-[#121212] text-white p-6 sm:p-7 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
      <div className="space-y-2 max-w-2xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-extrabold uppercase tracking-wider">
          <Flame className="h-3.5 w-3.5 text-amber-300" />
          Gourmet Quest de la Semaine
        </div>
        <h2 className="text-lg sm:text-xl font-black">
          Testez une adresse de fruits de mer à Ain Benian ou La Madrague
        </h2>
        <p className="text-xs text-white/85">
          Gagnez un boost immédiat de <strong>+200 points GoResto Club</strong> dès la clôture de votre table cette semaine.
        </p>

        <div className="pt-2 space-y-1.5 max-w-md">
          <div className="flex justify-between text-[11px] font-bold">
            <span>{done ? "Défi accompli !" : "Progression hebdomadaire"}</span>
            <span>{completedThisWeek} / {goal} visite</span>
          </div>
          <div className="h-2 rounded-full bg-black/30 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <Link
        href="/restaurants?q=poisson"
        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#FFF8F0] text-[#121212] hover:bg-amber-300 text-xs font-black shrink-0 transition-colors self-start lg:self-center"
      >
        <span>Voir les adresses éligibles</span>
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}
