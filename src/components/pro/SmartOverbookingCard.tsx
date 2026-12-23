"use client";

import { useState, useTransition } from "react";
import { ShieldCheck, TrendingUp, AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";
import { toggleSmartOverbookingAction } from "@/modules/pro/no-show-actions";
import type { SmartOverbookingReport } from "@/modules/reservations/reliability";

interface SmartOverbookingCardProps {
  restaurantId: string;
  initialEnabled: boolean;
  initialMaxPercent: number;
  report: SmartOverbookingReport;
}

const MARGIN_OPTIONS = [5, 8, 10] as const;

export function SmartOverbookingCard({
  restaurantId,
  initialEnabled,
  initialMaxPercent,
  report,
}: SmartOverbookingCardProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [maxPercent, setMaxPercent] = useState(
    MARGIN_OPTIONS.includes(initialMaxPercent as 5 | 8 | 10) ? initialMaxPercent : 10
  );
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSave = (nextEnabled: boolean, nextMaxPercent: number) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleSmartOverbookingAction({
        restaurantId,
        enabled: nextEnabled,
        maxPercent: nextMaxPercent,
      });

      if (!res.success) {
        setFeedback({ type: "err", msg: res.error ?? "Erreur de mise à jour." });
        return;
      }

      setEnabled(nextEnabled);
      setMaxPercent(nextMaxPercent);
      setFeedback({
        type: "ok",
        msg: nextEnabled
          ? `Surréservation sécurisée activée (+${nextMaxPercent}% max sur créneaux critiques).`
          : "Surréservation sécurisée désactivée.",
      });
    });
  };

  return (
    <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D94E28]/10 text-[#D94E28] text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Overbooking
            </span>
            <span className="text-[11px] text-[var(--muted-foreground)] font-medium">
              90 derniers jours
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-[var(--foreground)]">
            Surréservation Sécurisée &amp; Prévention No-Show
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] max-w-2xl">
            Optimise automatiquement votre taux d&apos;occupation sur les créneaux critiques (+5% à +10%)
            en fonction du taux historique de no-show de votre salle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl p-1">
            {MARGIN_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={isPending}
                onClick={() => handleSave(enabled, opt)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  maxPercent === opt
                    ? "bg-[#121212] text-[#FFF8F0] dark:bg-[#FFF8F0] dark:text-[#121212]"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                +{opt}%
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => handleSave(!enabled, maxPercent)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shadow-xs ${
              enabled
                ? "bg-[#D94E28] hover:bg-[#B83D1B] text-white"
                : "bg-[var(--input-bg)] hover:bg-[var(--border)] text-[var(--foreground)] border border-[var(--border)]"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {isPending
              ? "Mise à jour..."
              : enabled
                ? "Activée"
                : "Activer l'optimisation"}
          </button>
        </div>
      </div>

      {/* KPIs de No-Show & Recommandation */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]">
          <div className="text-[11px] font-medium text-[var(--muted-foreground)]">
            Taux No-Show pondéré
          </div>
          <div className="text-xl font-extrabold mt-1 text-[#D94E28]">
            {report.overallNoShowRatePercent}%
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
            {report.totalNoShows} no-show(s) • {report.totalLateCancels} annul. &lt;2h
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]">
          <div className="text-[11px] font-medium text-[var(--muted-foreground)]">
            Marge recommandée
          </div>
          <div className="text-xl font-extrabold mt-1 text-[var(--foreground)]">
            {report.recommendedMarginPercent > 0
              ? `+${report.recommendedMarginPercent}%`
              : "0% (Salle saine)"}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
            {report.extraCoversRecommended > 0
              ? `+${report.extraCoversRecommended} couverts tampons / service`
              : "Surréservation non nécessaire"}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" />
            CA mensuel récupérable
          </div>
          <div className="text-xl font-extrabold mt-1 text-emerald-700 dark:text-emerald-400">
            {formatDZD(report.estimatedRecoveredRevenueDZD)}
          </div>
          <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
            Estimation sur ticket moyen
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]">
          <div className="text-[11px] font-medium text-[var(--muted-foreground)]">
            Base d&apos;analyse
          </div>
          <div className="text-xl font-extrabold mt-1 text-[var(--foreground)]">
            {report.totalEvaluatedBookings}
          </div>
          <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
            réservations clôturées
          </div>
        </div>
      </div>

      {/* Créneaux critiques */}
      {report.criticalSlots.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Créneaux critiques identifiés
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {report.criticalSlots.map((slot) => (
              <div
                key={slot.time}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs"
              >
                <div>
                  <span className="font-mono font-extrabold text-[#D94E28]">
                    {slot.time}
                  </span>
                  <span className="text-[var(--muted-foreground)] ml-2">
                    ({slot.totalBookings} rés.)
                  </span>
                  <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                    {slot.noShowCount} no-show • {slot.lateCancelCount} annul. &lt;2h
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-[#D94E28]">
                    {slot.noShowRatePercent}%
                  </div>
                  <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {slot.recommendedMarginPercent > 0
                      ? `Rec. +${slot.recommendedMarginPercent}%`
                      : "Stable"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
              : "bg-[#D94E28]/10 text-[#D94E28] border-[#D94E28]/20"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}
    </section>
  );
}
