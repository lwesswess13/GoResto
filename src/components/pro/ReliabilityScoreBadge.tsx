"use client";

import { useState } from "react";
import { ShieldCheck, ShieldAlert, AlertTriangle, Info } from "lucide-react";
import type { ReliabilityProfile } from "@/modules/reservations/reliability";

interface ReliabilityScoreBadgeProps {
  profile: ReliabilityProfile;
}

export function ReliabilityScoreBadge({ profile }: ReliabilityScoreBadgeProps) {
  const [showDetails, setShowDetails] = useState(false);

  const badgeStyle =
    profile.tier === "GREEN"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
      : profile.tier === "RED_ALERT"
        ? "bg-[#D94E28]/15 text-[#D94E28] border-[#D94E28]/50 animate-pulse"
        : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25";

  const Icon =
    profile.tier === "GREEN"
      ? ShieldCheck
      : profile.tier === "RED_ALERT"
        ? ShieldAlert
        : AlertTriangle;

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setShowDetails((prev) => !prev)}
        title={`${profile.labelFr} — ${profile.detailFr}`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border transition-all cursor-pointer ${badgeStyle}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span>{profile.labelFr}</span>
        <Info className="h-3 w-3 opacity-60 shrink-0" />
      </button>

      {showDetails && (
        <div
          className="absolute left-0 top-full mt-2 z-30 w-72 p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xl text-xs text-[var(--foreground)] space-y-2"
          role="dialog"
          aria-label="Détail du score de fiabilité GoResto"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="font-extrabold text-[11px] uppercase tracking-wider text-[#D94E28]">
              GoResto Reliability Score
            </span>
            <span className="font-mono font-extrabold text-sm">
              {profile.isNewCustomer ? "N/A" : `${profile.score}/100`}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="font-extrabold text-sm text-emerald-700 dark:text-emerald-400">
                {profile.honoredCount}
              </div>
              <div className="text-[10px] text-[var(--muted-foreground)]">Honorées</div>
            </div>
            <div className="p-2 rounded-xl bg-[#D94E28]/10 border border-[#D94E28]/20">
              <div className="font-extrabold text-sm text-[#D94E28]">
                {profile.noShowCount}
              </div>
              <div className="text-[10px] text-[var(--muted-foreground)]">No-Shows</div>
            </div>
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <div className="font-extrabold text-sm text-amber-700 dark:text-amber-400">
                {profile.lateCancelCount}
              </div>
              <div className="text-[10px] text-[var(--muted-foreground)]">Annul. &lt;2h</div>
            </div>
          </div>

          <p className="text-[11px] text-[var(--muted-foreground)] leading-snug">
            {profile.detailFr}
          </p>
          <p
            dir="rtl"
            className="text-[11px] text-[var(--muted-foreground)] leading-snug border-t border-[var(--border)] pt-1.5 font-sans"
          >
            {profile.labelAr} — {profile.detailAr}
          </p>
        </div>
      )}
    </div>
  );
}

interface ReliabilityScorePillProps {
  score: number;
  compact?: boolean;
  requiresManualConfirm?: boolean;
}

/**
 * Badge visuel Anti-No-Show basé sur le score persisté (0-100) :
 * - Vert (>= 80)
 * - Orange (50-79)
 * - Rouge (< 50, alerte no-show)
 */
export function ReliabilityScorePill({
  score,
  compact = false,
  requiresManualConfirm = false,
}: ReliabilityScorePillProps) {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const isGreen = safeScore >= 80;
  const isOrange = safeScore >= 50 && safeScore < 80;

  const style = isGreen
    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
    : isOrange
      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
      : "bg-red-500/20 text-red-400 border-red-500/50 animate-pulse";

  const Icon = isGreen ? ShieldCheck : isOrange ? AlertTriangle : ShieldAlert;

  return (
    <span
      title={
        isGreen
          ? `Client fiable (${safeScore}/100)`
          : isOrange
            ? `Fiabilité modérée (${safeScore}/100)`
            : `Alerte No-Show (${safeScore}/100)`
      }
      className={`inline-flex items-center gap-1 rounded-full border font-bold ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      } ${style}`}
    >
      <Icon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
      <span>{safeScore}/100</span>
      {!compact && !isGreen && !isOrange && <span>· Alerte No-Show</span>}
      {requiresManualConfirm && (
        <span className="ml-0.5 rounded bg-amber-500/25 px-1 text-[9px] uppercase tracking-wide text-amber-300">
          À confirmer
        </span>
      )}
    </span>
  );
}
