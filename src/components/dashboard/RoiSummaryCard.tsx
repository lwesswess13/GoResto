"use client";

import React, { useState } from "react";
import {
  TrendingUp,
  CalendarCheck,
  Percent,
  QrCode,
  ShieldCheck,
  Printer,
  Loader2,
  Info,
} from "lucide-react";
import type { RestaurantRoiReport } from "@/lib/roi-calculator";
import { formatDZD } from "@/lib/algeria-formatters";
import { ChannelBreakdownSection } from "@/components/pro/ChannelBreakdownSection";

interface RoiSummaryCardProps {
  restaurantId: string;
  restaurantName: string;
  initialReport: RestaurantRoiReport;
}

type RoiPeriod = "30d" | "current_month" | "last_month";

const PERIOD_LABELS: Record<RoiPeriod, string> = {
  "30d": "30 jours",
  current_month: "Mois en cours",
  last_month: "Mois dernier",
};

export function RoiSummaryCard({
  restaurantId,
  restaurantName,
  initialReport,
}: RoiSummaryCardProps) {
  const [period, setPeriod] = useState<RoiPeriod>("30d");
  const [report, setReport] = useState<RestaurantRoiReport>(initialReport);
  const [loading, setLoading] = useState(false);

  const handlePeriodChange = async (nextPeriod: RoiPeriod) => {
    setPeriod(nextPeriod);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard/roi?restaurantId=${encodeURIComponent(restaurantId)}&period=${nextPeriod}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.data) setReport(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const progressPct = Math.min(
    100,
    Math.round(
      (report.totalWithSavingsDzd / Math.max(1, report.monthlySubscriptionDzd)) *
        100
    )
  );

  return (
    <section
      aria-label="ROI Mensuel GoResto"
      className="rounded-3xl border border-amber-500/20 bg-card p-5 sm:p-7 text-foreground shadow-xl space-y-6"
    >
      {/* Header + Sélecteur de période */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-[#F59E0B]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold">
              ROI GoResto — {restaurantName}
            </h2>
            <p className="text-xs text-muted-foreground">
              Valeur financière directe générée sur la période
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-border bg-background p-1 self-start sm:self-auto print:hidden">
          {(Object.keys(PERIOD_LABELS) as RoiPeriod[]).map((key) => (
            <button
              key={key}
              type="button"
              disabled={loading}
              onClick={() => handlePeriodChange(key)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                period === key
                  ? "bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D]"
                  : "text-muted-foreground hover:text-[#F6F2EB]"
              }`}
            >
              {PERIOD_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      {/* Chiffre Hero Safran + Badge rentabilité */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="bg-gradient-to-r from-[#F59E0B] to-[#EA580C] bg-clip-text text-3xl sm:text-4xl font-black tracking-tight text-transparent tabular-nums">
            +{formatDZD(report.totalWithSavingsDzd)} générés
          </span>

          {report.roiMultiplier >= 1.5 && (
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-[#F59E0B]">
              ×{String(report.roiMultiplier).replace(".", ",")} rentabilisé
            </span>
          )}

          {loading && (
            <Loader2 className="h-4 w-4 animate-spin text-[#F59E0B]" />
          )}
        </div>

        {/* Barre de progression rentabilité */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-background">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 4 Mini-tuiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-background p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <CalendarCheck className="h-4 w-4 text-[#F59E0B]" />
            <span>Résas en ligne &amp; Reels</span>
          </div>
          <p className="text-lg font-extrabold text-foreground tabular-nums">
            {formatDZD(report.onlineBookingsRevenueDzd)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {report.onlineBookingsCovers} couvert(s) honoré(s)
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-background p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Percent className="h-4 w-4 text-[#F59E0B]" />
            <span>Heures creuses remplies</span>
          </div>
          <p className="text-lg font-extrabold text-foreground tabular-nums">
            {formatDZD(report.promoSlotsRevenueDzd)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {report.promoSlotsTablesCount} table(s) PromoSlot
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-background p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <QrCode className="h-4 w-4 text-[#F59E0B]" />
            <span>Commandes QR à table</span>
          </div>
          <p className="text-lg font-extrabold text-foreground tabular-nums">
            {formatDZD(report.qrUpsellRevenueDzd)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {report.qrUpsellItemsCount} article(s) commandé(s)
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/15 bg-background p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-1 text-xs font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>No-shows évités</span>
            </span>
            <span
              title={`Estimation : ${report.monitoredCompletedCount} résa(s) surveillée(s) × ${report.avoidedNoShowRatePercent}% × ticket moyen réel (${formatDZD(report.averageTicketDzd)})`}
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-[#F59E0B] cursor-help"
            >
              Estimé <Info className="h-2.5 w-2.5" />
            </span>
          </div>
          <p className="text-lg font-extrabold text-emerald-400 tabular-nums">
            {formatDZD(report.estimatedSavedNoShowsDzd)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Basé sur ticket moy. ({formatDZD(report.averageTicketDzd)})
          </p>
        </div>
      </div>

      {report.channelBreakdown && (
        <div className="border-t border-border pt-5">
          <ChannelBreakdownSection metrics={report.channelBreakdown} darkTheme />
        </div>
      )}

      {/* Pied de carte : Coût abonnement + Export PDF */}
      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Coût de votre abonnement :{" "}
          <span className="font-bold text-foreground">
            {formatDZD(report.monthlySubscriptionDzd)}/mois
          </span>
        </p>

        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden inline-flex items-center gap-1.5 self-start rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground transition hover:border-amber-500/40 hover:text-[#F59E0B] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Exporter le bilan PDF / Partager</span>
        </button>
      </div>
    </section>
  );
}
