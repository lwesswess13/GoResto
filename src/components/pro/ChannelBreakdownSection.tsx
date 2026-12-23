import React from "react";
import { Utensils, ShoppingBag, ShieldAlert } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";

export interface ChannelBreakdownMetrics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  dineInRevenue: number;
  dineInOrdersCount: number;
  dineInAverageBasket: number;
  dineInSharePercent: number;
  takeawayRevenue: number;
  takeawayOrdersCount: number;
  takeawayAverageBasket: number;
  takeawaySharePercent: number;
  noShowCount: number;
  noShowEstimatedLoss: number;
}

interface ChannelBreakdownSectionProps {
  metrics: ChannelBreakdownMetrics;
  darkTheme?: boolean;
}

export function ChannelBreakdownSection({
  metrics,
  darkTheme = false,
}: ChannelBreakdownSectionProps) {
  const cardBg = darkTheme
    ? "bg-[#12100E] border-white/10 text-[#F6F2EB]"
    : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]";
  const mutedText = darkTheme
    ? "text-[#A8A095]"
    : "text-[var(--muted-foreground)]";

  return (
    <div className="space-y-4">
      {/* CA Total Encaissé */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}
      >
        <div>
          <p className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
            CA Total Encaissé (Sur place + Click &amp; Collect)
          </p>
          <p className="text-2xl font-black mt-0.5 tabular-nums">
            {formatDZD(metrics.totalRevenue)}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-extrabold">
            {metrics.totalOrders} commande{metrics.totalOrders > 1 ? "s" : ""}
          </p>
          <p className={mutedText}>
            Panier moyen : {formatDZD(metrics.averageOrderValue)}
          </p>
        </div>
      </div>

      {/* 2 cartes comparatives côte à côte */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
              <Utensils className="h-4 w-4 text-sky-400" />
              Réservations / Sur place
            </span>
            <span className="rounded-full bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 text-[11px] font-black text-sky-400">
              {metrics.dineInSharePercent}%
            </span>
          </div>
          <p className="text-xl font-black tabular-nums">
            {formatDZD(metrics.dineInRevenue)}
          </p>
          <div className={`flex items-center justify-between text-xs ${mutedText}`}>
            <span>
              {metrics.dineInOrdersCount} commande
              {metrics.dineInOrdersCount > 1 ? "s" : ""}
            </span>
            <span>Panier moyen : {formatDZD(metrics.dineInAverageBasket)}</span>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-2 ${
            darkTheme
              ? "bg-[#12100E] border-[#F59E0B]/35 text-[#F6F2EB]"
              : "bg-[var(--card)] border-[#F59E0B]/35 text-[var(--foreground)]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#F59E0B]">
              <ShoppingBag className="h-4 w-4" />
              Click &amp; Collect (À emporter)
            </span>
            <span className="rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-2.5 py-0.5 text-[11px] font-black text-[#F59E0B]">
              {metrics.takeawaySharePercent}%
            </span>
          </div>
          <p className="text-xl font-black tabular-nums">
            {formatDZD(metrics.takeawayRevenue)}
          </p>
          <div className={`flex items-center justify-between text-xs ${mutedText}`}>
            <span>
              {metrics.takeawayOrdersCount} commande
              {metrics.takeawayOrdersCount > 1 ? "s" : ""}
            </span>
            <span>
              Panier moyen : {formatDZD(metrics.takeawayAverageBasket)}
            </span>
          </div>
        </div>
      </div>

      {/* Barre de répartition horizontale */}
      <div className="space-y-1.5">
        <div className={`flex items-center justify-between text-[11px] font-bold ${mutedText}`}>
          <span>{metrics.dineInSharePercent}% Sur place</span>
          <span>{metrics.takeawaySharePercent}% Click &amp; Collect</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10 flex">
          <div
            className="h-full bg-sky-500 transition-all duration-500"
            style={{ width: `${metrics.dineInSharePercent}%` }}
          />
          <div
            className="h-full bg-gradient-to-r from-[#D94E28] to-[#F59E0B] transition-all duration-500"
            style={{ width: `${metrics.takeawaySharePercent}%` }}
          />
        </div>
      </div>

      {/* Indicateur séparé No-Shows (informatif, hors CA) */}
      {metrics.noShowCount > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-400">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            Commandes Click &amp; Collect non récupérées (No-Show, hors CA) :{" "}
            <strong>{metrics.noShowCount}</strong>
          </span>
          <span className="font-mono font-bold">
            Manque à gagner estimé : {formatDZD(metrics.noShowEstimatedLoss)}
          </span>
        </div>
      )}
    </div>
  );
}
