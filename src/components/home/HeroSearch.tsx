"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, Calendar, Clock, Users, Sparkles } from "lucide-react";

const TIME_OPTIONS = [
  "12:30",
  "13:00",
  "13:30",
  "19:30",
  "20:00",
  "20:30",
  "21:00",
  "21:30",
];

const COVERS_OPTIONS = [
  { value: "1", label: "1 pers" },
  { value: "2", label: "2 pers" },
  { value: "3", label: "3 pers" },
  { value: "4", label: "4 pers" },
  { value: "5", label: "5 pers" },
  { value: "6", label: "6+ pers" },
];

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("20:00");
  const [covers, setCovers] = useState("2");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (date) params.set("date", date);
    if (time) params.set("time", time);
    if (covers) params.set("covers", covers);
    router.push(`/restaurants?${params.toString()}`);
  };

  return (
    <section className="relative overflow-hidden bg-[#0F0E0D] text-white">
      {/* Fond immersif avec double dégradé sombre pour lisibilité parfaite */}
      <div className="absolute inset-0">
        <Image
          src="/images/home/hero-algiers.jpg"
          alt="Table chaleureuse et cuisine méditerranéenne à Alger"
          fill
          priority
          fetchPriority="high"
          sizes="100vw"
          className="object-cover object-center opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F0E0D] via-[#0F0E0D]/75 to-[#0F0E0D]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F0E0D]/85 via-[#0F0E0D]/45 to-transparent" />
      </div>

      {/* Contenu Hero */}
      <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-20 lg:px-8">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-[#1A1715]/80 px-3.5 py-1.5 text-xs font-medium text-amber-300 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>Réservation instantanée · Sans carte bancaire</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[54px] leading-[1.08]">
            Les meilleures tables d&apos;
            <span className="bg-gradient-to-r from-[#F59E0B] to-[#EA580C] bg-clip-text text-transparent">
              Alger
            </span>
            , réservées en{" "}
            <span className="bg-gradient-to-r from-[#F59E0B] to-[#EA580C] bg-clip-text text-transparent">
              10 secondes
            </span>
            .
          </h1>

          <p className="max-w-2xl text-sm sm:text-lg text-zinc-200 leading-relaxed">
            Découvrez les pépites près de chez vous, profitez de créneaux à prix réduits et confirmez instantanément.
          </p>
        </div>

        {/* Barre de recherche flottante */}
        <form
          onSubmit={handleSubmit}
          aria-label="Rechercher une table à Alger"
          className="mt-8 rounded-3xl lg:rounded-full border border-border bg-card p-2.5 sm:p-3 backdrop-blur-md shadow-2xl shadow-black/40"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center lg:gap-0">
            {/* Quartier / Resto */}
            <div className="lg:flex-[2] flex items-center gap-3 rounded-2xl lg:rounded-l-full px-3.5 py-2.5 hover:bg-white/[0.03] transition-colors">
              <Search className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="hero-query"
                  className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Quartier ou resto
                </label>
                <input
                  id="hero-query"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Sidi Yahia, Hydra, El Biar..."
                  className="w-full bg-transparent !bg-transparent !border-0 !p-0 text-sm font-medium text-foreground placeholder:text-[#A8A095]/70 focus:outline-none"
                />
              </div>
            </div>

            <div className="hidden lg:block h-8 w-px shrink-0 bg-white/10" />

            {/* Date */}
            <div className="lg:flex-1 flex items-center gap-2.5 rounded-2xl px-3 py-2.5 hover:bg-white/[0.03] transition-colors">
              <Calendar className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="hero-date"
                  className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Date
                </label>
                <input
                  id="hero-date"
                  type="date"
                  value={date}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-transparent !bg-transparent !border-0 !p-0 text-xs sm:text-sm font-medium text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div className="hidden lg:block h-8 w-px shrink-0 bg-white/10" />

            {/* Heure */}
            <div className="lg:w-28 flex items-center gap-2.5 rounded-2xl px-3 py-2.5 hover:bg-white/[0.03] transition-colors">
              <Clock className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="hero-time"
                  className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Heure
                </label>
                <select
                  id="hero-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-transparent !bg-transparent !border-0 !p-0 text-sm font-medium text-foreground focus:outline-none cursor-pointer"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t} className="bg-card text-foreground">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="hidden lg:block h-8 w-px shrink-0 bg-white/10" />

            {/* Couverts */}
            <div className="lg:w-32 flex items-center gap-2.5 rounded-2xl px-3 py-2.5 hover:bg-white/[0.03] transition-colors">
              <Users className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="hero-covers"
                  className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Couverts
                </label>
                <select
                  id="hero-covers"
                  value={covers}
                  onChange={(e) => setCovers(e.target.value)}
                  className="w-full bg-transparent !bg-transparent !border-0 !p-0 text-sm font-medium text-foreground focus:outline-none cursor-pointer"
                >
                  {COVERS_OPTIONS.map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                      className="bg-card text-foreground"
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bouton CTA Safran / Orange épicé */}
            <div className="sm:col-span-2 lg:pl-2 shrink-0">
              <button
                type="submit"
                className="w-full rounded-2xl lg:rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-3.5 text-sm font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 transition-all duration-200 hover:brightness-110 hover:shadow-amber-500/35 active:scale-[0.98] cursor-pointer"
              >
                Trouver une table
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
