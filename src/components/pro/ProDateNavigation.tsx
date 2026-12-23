"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { format, addDays, isSameDay, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

interface ProDateNavigationProps {
  currentDateStr: string;
}

export function ProDateNavigation({ currentDateStr }: ProDateNavigationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const selectedDate = parseISO(currentDateStr);
  const today = new Date();
  const tomorrow = addDays(today, 1);
  const dayAfterTomorrow = addDays(today, 2);

  const navigateToDate = (targetDate: Date) => {
    const params = new URLSearchParams(searchParams.toString());
    const formatted = format(targetDate, "yyyy-MM-dd");
    params.set("date", formatted);
    router.push(`/pro?${params.toString()}`);
  };

  const isToday = isSameDay(selectedDate, today);
  const isTomorrow = isSameDay(selectedDate, tomorrow);
  const isDayAfter = isSameDay(selectedDate, dayAfterTomorrow);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--card)] p-3 rounded-2xl border border-[var(--border)] shadow-xs">
      {/* Raccourcis Rapides */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => navigateToDate(today)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isToday
              ? "bg-[#D94E28] text-white shadow-xs"
              : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          Aujourd&apos;hui
        </button>

        <button
          type="button"
          onClick={() => navigateToDate(tomorrow)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isTomorrow
              ? "bg-[#D94E28] text-white shadow-xs"
              : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          Demain
        </button>

        <button
          type="button"
          onClick={() => navigateToDate(dayAfterTomorrow)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
            isDayAfter
              ? "bg-[#D94E28] text-white shadow-xs"
              : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          Après-demain
        </button>
      </div>

      {/* Sélecteur calendrier précis avec chevrons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigateToDate(addDays(selectedDate, -1))}
          className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] hover:bg-[var(--card)] text-[var(--foreground)]"
          title="Jour précédent"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="relative flex items-center">
          <Calendar className="h-4 w-4 text-[#D94E28] absolute left-3 pointer-events-none" />
          <input
            type="date"
            value={currentDateStr}
            onChange={(e) => {
              if (e.target.value) {
                const params = new URLSearchParams(searchParams.toString());
                params.set("date", e.target.value);
                router.push(`/pro?${params.toString()}`);
              }
            }}
            className="pl-9 pr-3 py-1.5 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
          />
        </div>

        <button
          type="button"
          onClick={() => navigateToDate(addDays(selectedDate, 1))}
          className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] hover:bg-[var(--card)] text-[var(--foreground)]"
          title="Jour suivant"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
