"use client";

import { useState, useTransition } from "react";
import { Gift, Sparkles, CheckCircle2, Loader2 } from "lucide-react";
import { scratchMysteryBillAction } from "@/modules/gamification/actions";
import { playVictoryChime, triggerHaptic } from "@/lib/gamification-audio";

interface MysteryBillScratchCardProps {
  referenceNumber: string;
  initialRewardLabel?: string | null;
}

export function MysteryBillScratchCard({
  referenceNumber,
  initialRewardLabel = null,
}: MysteryBillScratchCardProps) {
  const [reward, setReward] = useState<string | null>(initialRewardLabel);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleScratch = () => {
    setError(null);
    triggerHaptic([15, 25, 40]);
    startTransition(async () => {
      const res = await scratchMysteryBillAction(referenceNumber);
      if (!res.success) {
        setError(res.error);
        return;
      }
      playVictoryChime();
      setReward(res.rewardLabel);
    });
  };

  return (
    <div className="rounded-2xl border-2 border-amber-500/40 bg-gradient-to-br from-[#121212] to-zinc-900 text-[#FFF8F0] p-5 space-y-3 shadow-md">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
          <Gift className="h-4 w-4" />
          L&apos;Addition Mystère
        </span>
        <span className="font-mono text-[11px] text-zinc-400">
          Réf : {referenceNumber}
        </span>
      </div>

      {reward ? (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-center space-y-1.5">
          <CheckCircle2 className="h-6 w-6 text-amber-400 mx-auto" />
          <div className="text-xs font-bold text-amber-200">
            Félicitations ! Vous avez gagné :
          </div>
          <div className="text-sm font-black text-white">{reward}</div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-zinc-300">
            Votre repas est terminé ! Grattez votre case GoResto pour gagner des points fidélité bonus, un bon en DA ou le statut VIP.
          </p>
          {error && (
            <p className="text-xs text-rose-400 font-semibold">{error}</p>
          )}
          <button
            type="button"
            disabled={isPending}
            onClick={handleScratch}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D94E28] via-amber-500 to-[#D94E28] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Tenter la Surprise GoResto</span>
          </button>
        </div>
      )}
    </div>
  );
}
