"use client";

import { useEffect, useState, useTransition } from "react";
import { Zap, Timer, CheckCircle2 } from "lucide-react";
import { claimFlashDropAction } from "@/modules/gamification/actions";
import { playVictoryChime, triggerHaptic } from "@/lib/gamification-audio";

export interface FlashDropItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  communeName: string;
  timeSlot: string;
  covers: number;
}

interface FlashDropsTickerProps {
  drops: FlashDropItem[];
}

export function FlashDropsTicker({ drops }: FlashDropsTickerProps) {
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [bookedRefs, setBookedRefs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 15 * 60));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleBook = (drop: FlashDropItem) => {
    setError(null);
    startTransition(async () => {
      const res = await claimFlashDropAction({
        restaurantId: drop.restaurantId,
        timeSlot: drop.timeSlot,
        covers: drop.covers,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      playVictoryChime();
      triggerHaptic(25);
      setBookedRefs((prev) => ({ ...prev, [drop.id]: res.referenceNumber }));
    });
  };

  return (
    <section className="rounded-3xl border border-[#D94E28]/30 bg-card text-white p-5 sm:p-6 shadow-md space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#D94E28] text-white animate-pulse">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-black">
              Drops Flash de Dernière Minute
            </h2>
            <p className="text-xs text-zinc-400">
              Désistements du soir en direct — réservation instantanée en 1 tap.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D94E28]/20 border border-[#D94E28]/40 font-mono text-xs font-extrabold text-[#FFF8F0]">
          <Timer className="h-3.5 w-3.5 text-[#D94E28]" />
          <span>Expiration fenêtre : {mins}:{secs}</span>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#D94E28]/20 border border-[#D94E28]/40 text-xs text-rose-200">
          {error}
        </div>
      )}

      {drops.length === 0 ? (
        <div className="text-xs text-zinc-400 py-3">
          Aucun désistement actif à la seconde. Revenez avant 20h00 !
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {drops.map((drop) => {
            const ref = bookedRefs[drop.id];
            return (
              <div
                key={drop.id}
                className="p-4 rounded-2xl bg-card border border-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-bold text-[#D94E28]">
                    {drop.timeSlot} • {drop.covers} pers.
                  </div>
                  <div className="text-sm font-extrabold truncate">
                    {drop.restaurantName}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {drop.communeName}
                  </div>
                </div>

                {ref ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-[11px] font-mono font-bold shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {ref}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleBook(drop)}
                    className="px-3.5 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 active:scale-[0.98] transition-transform"
                  >
                    1-Tap
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
