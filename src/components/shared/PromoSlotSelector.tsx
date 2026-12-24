"use client";

import React from "react";
import { parseISO } from "date-fns";
import { Sparkles, Clock } from "lucide-react";

export interface PublicPromoSlot {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  discountPercent: number;
  maxCovers: number;
  currentCovers: number;
  label?: string | null;
}

export interface AvailabilitySlotItem {
  time: string;
  available: boolean;
  reason?: "CLOSED" | "TABLES_FULL" | "PAST";
  remainingTablesCount: number;
}

interface PromoSlotSelectorProps {
  slots: AvailabilitySlotItem[];
  promoSlots: PublicPromoSlot[];
  selectedDate: string;
  covers: number;
  selectedTime: string | null;
  onSelect: (
    time: string,
    promoSlotId: string | null,
    discountPercent: number | null
  ) => void;
}

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Trouve le meilleur PromoSlot actif applicable à un créneau horaire donné.
 */
export function matchPromoForSlot(
  promoSlots: PublicPromoSlot[],
  selectedDate: string,
  time: string,
  covers: number
): PublicPromoSlot | null {
  if (!promoSlots.length) return null;
  const dayOfWeek = parseISO(selectedDate).getDay();
  const min = toMinutes(time);

  const matching = promoSlots.filter((p) => {
    if (p.dayOfWeek !== dayOfWeek) return false;
    if (p.currentCovers + covers > p.maxCovers) return false;
    return min >= toMinutes(p.startTime) && min <= toMinutes(p.endTime);
  });

  if (matching.length === 0) return null;
  return matching.sort((a, b) => b.discountPercent - a.discountPercent)[0];
}

export function PromoSlotSelector({
  slots,
  promoSlots,
  selectedDate,
  covers,
  selectedTime,
  onSelect,
}: PromoSlotSelectorProps) {
  if (slots.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted/50 p-4 text-center text-xs text-muted-foreground">
        <Clock className="mx-auto mb-1.5 h-4 w-4 text-zinc-500" />
        Aucun créneau disponible pour cette date.
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-3 sm:grid-cols-4 gap-2"
      role="radiogroup"
      aria-label="Sélection de l'heure et des promotions"
    >
      {slots.map((slot) => {
        const promo = slot.available
          ? matchPromoForSlot(promoSlots, selectedDate, slot.time, covers)
          : null;
        const isSelected = selectedTime === slot.time;

        return (
          <button
            key={slot.time}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={!slot.available}
            onClick={() =>
              onSelect(
                slot.time,
                promo?.id ?? null,
                promo?.discountPercent ?? null
              )
            }
            className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-[#D94E28] ${
              !slot.available
                ? "cursor-not-allowed border-border/60 bg-muted/40 text-muted-foreground/60 line-through"
                : isSelected
                  ? "border-[#D94E28] bg-[#D94E28] text-white shadow-md shadow-[#D94E28]/25"
                  : promo
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:border-emerald-400"
                    : "border-border bg-card text-foreground hover:border-zinc-400 dark:hover:border-zinc-600"
            }`}
          >
            <span>{slot.time}</span>
            {promo && (
              <span
                className={`mt-1 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />-{promo.discountPercent}%
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
