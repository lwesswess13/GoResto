"use client";

import { useState, useTransition } from "react";
import {
  analyzeAndImproveRestaurantAction,
  applyAiRecommendationAction,
  type RestaurantAiInsights,
} from "@/modules/ai/self-improve";
import { Sparkles, Loader2, CheckCircle2, ArrowRight } from "lucide-react";

interface AiCoachCardProps {
  restaurantId: string;
}

export function AiCoachCard({ restaurantId }: AiCoachCardProps) {
  const [insights, setInsights] = useState<RestaurantAiInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();

  const handleAnalyze = () => {
    setError(null);
    startTransition(async () => {
      const res = await analyzeAndImproveRestaurantAction(restaurantId);
      if (res.success && res.data) {
        setInsights(res.data);
      } else {
        setError(res.error || "Analyse impossible.");
      }
    });
  };

  const handleApply = (
    recId: string,
    actionType: "ENABLE_OVERBOOKING" | "ENABLE_AUTOCONFIRM",
    percent?: number
  ) => {
    startTransition(async () => {
      const res = await applyAiRecommendationAction(restaurantId, actionType, percent);
      if (res.success) {
        setAppliedIds((prev) => [...prev, recId]);
      } else {
        setError(res.error || "Action impossible.");
      }
    });
  };

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D94E28]" />
            Assistant d&apos;optimisation
          </h3>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Analyse vos réservations, avis clients et commandes pour suggérer des réglages utiles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-card dark:bg-white text-foreground dark:text-zinc-900 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyse en cours...
            </>
          ) : insights ? (
            "Actualiser l'analyse"
          ) : (
            "Lancer l'analyse"
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-rose-500 font-medium">{error}</p>
      )}

      {insights && (
        <div className="space-y-4 pt-2 border-t border-[var(--border)]">
          <p className="text-xs leading-relaxed text-[var(--foreground)] bg-[var(--input-bg)] p-3.5 rounded-2xl border border-[var(--border)]">
            {insights.summary}
          </p>

          {insights.recommendations.length === 0 ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Vos paramètres actuels sont déjà bien adaptés à votre activité.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.recommendations.map((rec) => {
                const isApplied = appliedIds.includes(rec.id);
                return (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-[var(--border)] p-4 space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold">{rec.title}</h4>
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {rec.impact}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed">
                        {rec.detail}
                      </p>
                    </div>

                    {rec.actionType && (
                      <div className="pt-1">
                        {isApplied ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Appliqué
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleApply(rec.id, rec.actionType!, rec.actionPayload?.percent)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D94E28] hover:underline cursor-pointer"
                          >
                            Appliquer ce réglage <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
