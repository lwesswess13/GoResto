"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Filter } from "lucide-react";

interface ProFinancesPeriodFilterProps {
  currentPeriod: string;
  startDate?: string;
  endDate?: string;
}

export function ProFinancesPeriodFilter({
  currentPeriod,
  startDate,
  endDate,
}: ProFinancesPeriodFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handlePeriodChange = (period: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("period", period);
    params.delete("startDate");
    params.delete("endDate");
    router.push(`/pro/finances?${params.toString()}`);
  };

  const handleCustomDateChange = (start: string, end: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("period", "custom");
    if (start) params.set("startDate", start);
    if (end) params.set("endDate", end);
    router.push(`/pro/finances?${params.toString()}`);
  };

  return (
    <div className="bg-[var(--card)] border border-[var(--border)] p-4 rounded-2xl shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Raccourcis de sélection */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handlePeriodChange("today")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              currentPeriod === "today"
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Aujourd&apos;hui
          </button>

          <button
            type="button"
            onClick={() => handlePeriodChange("week")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              currentPeriod === "week"
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            7 Derniers Jours
          </button>

          <button
            type="button"
            onClick={() => handlePeriodChange("month")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              currentPeriod === "month"
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Ce Mois-ci
          </button>

          <button
            type="button"
            onClick={() => handlePeriodChange("year")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              currentPeriod === "year"
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Cette Année
          </button>

          <button
            type="button"
            onClick={() => handlePeriodChange("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              currentPeriod === "all"
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            Historique Global (Tout)
          </button>
        </div>

        {/* Sélection manuelle de dates */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Calendar className="h-4 w-4 text-[#D94E28] shrink-0" />
          <span className="text-[var(--muted-foreground)] font-medium">Du :</span>
          <input
            type="date"
            value={startDate || ""}
            onChange={(e) => handleCustomDateChange(e.target.value, endDate || "")}
            className="px-2.5 py-1 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
          />
          <span className="text-[var(--muted-foreground)] font-medium">Au :</span>
          <input
            type="date"
            value={endDate || ""}
            onChange={(e) => handleCustomDateChange(startDate || "", e.target.value)}
            className="px-2.5 py-1 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
          />
        </div>
      </div>
    </div>
  );
}
