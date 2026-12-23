"use client";

import React from "react";
import { Clock } from "lucide-react";
import { OrderType } from "@prisma/client";

export const KDS_TIMER_WARN_MINUTES = 10;
export const KDS_TIMER_URGENT_MINUTES = 18;

export function getTimerUrgencyLevel(
  createdAt: string,
  nowMs: number,
  warnMinutes: number = KDS_TIMER_WARN_MINUTES,
  urgentMinutes: number = KDS_TIMER_URGENT_MINUTES
): "normal" | "warn" | "urgent" {
  const elapsedMin = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAt).getTime()) / 60000)
  );
  if (elapsedMin > urgentMinutes) return "urgent";
  if (elapsedMin >= warnMinutes) return "warn";
  return "normal";
}

export function getTimerTopBorderClass(
  createdAt: string,
  nowMs: number,
  warnMinutes: number = KDS_TIMER_WARN_MINUTES,
  urgentMinutes: number = KDS_TIMER_URGENT_MINUTES
): string {
  const level = getTimerUrgencyLevel(createdAt, nowMs, warnMinutes, urgentMinutes);
  if (level === "urgent") return "border-t-2 border-t-rose-500";
  if (level === "warn") return "border-t-2 border-t-amber-500";
  return "border-t-2 border-t-emerald-500";
}

function formatElapsed(createdAt: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAt).getTime()) / 1000)
  );
  const totalMin = Math.floor(diffSec / 60);
  if (totalMin >= 60) {
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h}h${String(m).padStart(2, "0")}`;
  }
  const s = diffSec % 60;
  return `${String(totalMin).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface OrderElapsedTimerProps {
  createdAt: string;
  orderType: OrderType;
  pickupTime?: string | null;
  nowMs: number;
  warnMinutes?: number;
  urgentMinutes?: number;
}

export function OrderElapsedTimer({
  createdAt,
  orderType,
  pickupTime,
  nowMs,
  warnMinutes = KDS_TIMER_WARN_MINUTES,
  urgentMinutes = KDS_TIMER_URGENT_MINUTES,
}: OrderElapsedTimerProps) {
  const level = getTimerUrgencyLevel(createdAt, nowMs, warnMinutes, urgentMinutes);
  const elapsedLabel = formatElapsed(createdAt, nowMs);

  const badgeClass =
    level === "urgent"
      ? "bg-rose-600 text-white animate-pulse"
      : level === "warn"
        ? "bg-amber-500 text-slate-950"
        : "bg-emerald-600 text-white";

  let pickupDeltaLabel: string | null = null;
  let pickupOverdue = false;

  if (orderType === "TAKEAWAY" && pickupTime) {
    const diffMs = new Date(pickupTime).getTime() - nowMs;
    const diffMin = Math.ceil(diffMs / 60000);
    if (diffMin > 0) {
      pickupDeltaLabel = `Dans ${diffMin} min`;
    } else {
      pickupOverdue = true;
      const absMin = Math.abs(diffMin);
      pickupDeltaLabel = `-${String(absMin).padStart(2, "0")} min`;
    }
  }

  return (
    <div className="flex flex-col items-end gap-0.5 shrink-0">
      <span
        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-black font-mono leading-none ${badgeClass}`}
      >
        <Clock className="h-2.5 w-2.5" />
        {elapsedLabel}
      </span>
      {pickupDeltaLabel && (
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-black font-mono leading-none ${
            pickupOverdue
              ? "bg-rose-600 text-white animate-pulse"
              : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
          }`}
        >
          {pickupDeltaLabel}
        </span>
      )}
    </div>
  );
}
