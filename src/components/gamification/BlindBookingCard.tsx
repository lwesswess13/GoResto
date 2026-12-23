"use client";

import { useState, useTransition } from "react";
import { EyeOff, CheckCircle2, Sparkles } from "lucide-react";
import { createBlindBookingAction } from "@/modules/gamification/actions";
import { formatDZD } from "@/lib/algeria-formatters";
import { playVictoryChime, triggerHaptic } from "@/lib/gamification-audio";

interface BlindBookingCardProps {
  wilayas: Array<{ code: string; nameFr: string }>;
}

export function BlindBookingCard({ wilayas }: BlindBookingCardProps) {
  const [wilayaCode, setWilayaCode] = useState(wilayas[0]?.code ?? "16");
  const [budgetPerPersonDZD, setBudgetPerPersonDZD] = useState(3000);
  const [covers, setCovers] = useState(2);
  const [timeSlot, setTimeSlot] = useState("20:30");
  const [preferences, setPreferences] = useState("");
  const [confirmation, setConfirmation] = useState<{
    referenceNumber: string;
    revealHint: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createBlindBookingAction({
        wilayaCode,
        budgetPerPersonDZD,
        covers,
        timeSlot,
        preferences: preferences || undefined,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      playVictoryChime();
      triggerHaptic([20, 30, 20]);
      setConfirmation({
        referenceNumber: res.referenceNumber,
        revealHint: res.revealHint,
      });
    });
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 shadow-xs space-y-5">
      <div className="border-b border-[var(--border)] pb-4">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#D94E28]">
          <EyeOff className="h-3.5 w-3.5" />
          Blind Booking
        </span>
        <h2 className="text-xl font-black mt-1">
          Le &laquo; Menu Découverte à l&apos;Aveugle &raquo;
        </h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Indiquez votre wilaya, votre budget en DA et vos préférences : le nom et l&apos;adresse du restaurant sont révélés 3h avant le repas.
        </p>
      </div>

      {confirmation ? (
        <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2 text-center">
          <CheckCircle2 className="h-9 w-9 text-emerald-500 mx-auto" />
          <h3 className="text-base font-black">Table Mystère réservée pour demain !</h3>
          <p className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
            Référence : {confirmation.referenceNumber}
          </p>
          <p className="text-xs text-[var(--muted-foreground)]">
            {confirmation.revealHint}
          </p>
          <button
            type="button"
            onClick={() => setConfirmation(null)}
            className="mt-2 px-4 py-2 rounded-xl border border-[var(--border)] text-xs font-bold cursor-pointer"
          >
            Faire une autre réservation à l&apos;aveugle
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#D94E28]/10 border border-[#D94E28]/25 text-xs font-semibold text-[#D94E28]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Wilaya</label>
              <select
                value={wilayaCode}
                onChange={(e) => setWilayaCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-semibold"
              >
                {wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.code} — {w.nameFr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">
                Budget / pers. ({formatDZD(budgetPerPersonDZD)})
              </label>
              <input
                type="range"
                min={1000}
                max={8000}
                step={500}
                value={budgetPerPersonDZD}
                onChange={(e) => setBudgetPerPersonDZD(Number(e.target.value))}
                className="w-full accent-[#D94E28] mt-2"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">Convives</label>
              <select
                value={covers}
                onChange={(e) => setCovers(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-semibold"
              >
                {[1, 2, 3, 4, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} personne{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Créneau (demain)</label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-semibold"
              >
                {["12:30", "13:30", "19:30", "20:30", "21:30"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            placeholder="Allergies ou préférences (ex: Sans crustacés, vue mer si possible...)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs"
          />

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#121212] text-[#FFF8F0] dark:bg-[#FFF8F0] dark:text-[#121212] text-xs font-black cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[#D94E28]" />
            {isPending ? "Sélection secrète..." : "Réserver ma Table Mystère"}
          </button>
        </form>
      )}
    </section>
  );
}
