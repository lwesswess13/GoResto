"use client";

import { useState, useTransition } from "react";
import { Lock, Unlock, KeyRound, Sparkles, CheckCircle2 } from "lucide-react";
import { claimSecretDropAction } from "@/modules/gamification/actions";
import { playVictoryChime, triggerHaptic } from "@/lib/gamification-audio";

export interface SecretDropView {
  id: string;
  restaurantName: string;
  communeName: string;
  title: string;
  availableDate: string;
  timeSlot: string;
  guestsCount: number;
  requiresCode: boolean;
}

interface SecretTablesSectionProps {
  drops: SecretDropView[];
}

export function SecretTablesSection({ drops }: SecretTablesSectionProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [claimedRefs, setClaimedRefs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleClaim = (drop: SecretDropView) => {
    setError(null);
    startTransition(async () => {
      const res = await claimSecretDropAction({
        dropId: drop.id,
        accessCode: drop.requiresCode ? codes[drop.id] : undefined,
      });

      if (!res.success) {
        setError(res.error);
        return;
      }
      playVictoryChime();
      triggerHaptic([25, 40]);
      setClaimedRefs((prev) => ({ ...prev, [drop.id]: res.referenceNumber }));
    });
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
            <Sparkles className="h-3.5 w-3.5" />
            Exclusivité &amp; Rareté
          </span>
          <h2 className="text-xl font-black mt-1">
            Les Cartes Secrètes &amp; Tables Cachées
          </h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Grattez une carte holographique pour dévoiler un créneau privé introuvable par téléphone.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#D94E28]/10 border border-[#D94E28]/25 text-xs font-semibold text-[#D94E28]">
          {error}
        </div>
      )}

      {drops.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--muted-foreground)]">
          Les prochaines Tables Secrètes de la semaine seront dévoilées ce jeudi à 18h00.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {drops.map((drop) => {
            const isRevealed = Boolean(revealedIds[drop.id]);
            const claimedRef = claimedRefs[drop.id];

            return (
              <div
                key={drop.id}
                className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-br from-zinc-900 via-[#1a1118] to-[#121212] text-[#FFF8F0] p-5 space-y-4 shadow-md"
              >
                {!isRevealed ? (
                  <div className="min-h-[160px] flex flex-col items-center justify-center text-center space-y-3">
                    <Lock className="h-8 w-8 text-amber-400 animate-pulse" />
                    <div className="text-xs font-bold text-zinc-300">
                      Table Confidentielle • {drop.communeName}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(15);
                        setRevealedIds((prev) => ({ ...prev, [drop.id]: true }));
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 text-[#121212] text-xs font-black cursor-pointer shadow-md hover:opacity-95"
                    >
                      Gratter pour dévoiler
                    </button>
                  </div>
                ) : claimedRef ? (
                  <div className="min-h-[160px] flex flex-col items-center justify-center text-center space-y-2">
                    <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                    <div className="text-sm font-black">Table Secrète Réservée !</div>
                    <div className="font-mono text-xs px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">
                      Réf : {claimedRef}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold">
                      <span className="flex items-center gap-1">
                        <Unlock className="h-3.5 w-3.5" />
                        Dévoilée
                      </span>
                      <span>
                        {drop.timeSlot} • {drop.guestsCount} pers.
                      </span>
                    </div>
                    <div>
                      <h3 className="font-black text-sm">{drop.title}</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {drop.restaurantName} ({drop.communeName})
                      </p>
                    </div>
                    {drop.requiresCode && (
                      <div className="relative">
                        <KeyRound className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={codes[drop.id] ?? ""}
                          onChange={(e) =>
                            setCodes((prev) => ({ ...prev, [drop.id]: e.target.value }))
                          }
                          placeholder="Mot de passe communautaire"
                          className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-xs text-white"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleClaim(drop)}
                      className="w-full py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {isPending ? "Verrouillage..." : "Réserver cette table privée"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
