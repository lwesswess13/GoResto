"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  Navigation,
} from "lucide-react";
import { ALGIERS_ZONES } from "@/lib/constants/algiers-zones";

export interface HomeWilayaOption {
  code: string;
  nameFr: string;
}

interface QuickSearchFilterProps {
  wilayas?: HomeWilayaOption[];
}

const QUICK_PILLS = [
  { label: "Terrasse", param: "tag=Terrasse" },
  { label: "Cuisine Algérienne", param: "tag=Algérien" },
  { label: "Poissons", param: "tag=Poisson" },
  { label: "Affaires", param: "tag=Affaires" },
  { label: "Offres", param: "promo=1", highlight: true },
];

export function QuickSearchFilter({}: QuickSearchFilterProps) {
  const router = useRouter();
  const [quartier, setQuartier] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [service, setService] = useState<"MIDI" | "SOIR">("SOIR");
  const [covers, setCovers] = useState("2");
  const [geoLoading, setGeoLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (quartier) params.set("quartier", quartier);
    if (date) params.set("date", date);
    if (service) params.set("service", service);
    if (covers) params.set("covers", covers);
    const qs = params.toString();
    router.push(`/restaurants${qs ? `?${qs}` : ""}`);
  };

  const handleNearMe = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      router.push("/restaurants");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        router.push(
          `/restaurants?lat=${pos.coords.latitude.toFixed(5)}&lng=${pos.coords.longitude.toFixed(5)}`
        );
      },
      () => {
        setGeoLoading(false);
        router.push("/restaurants");
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  return (
    <div className="w-full space-y-4">
      {/* Pilule Unifiée */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#E6E2DA] dark:border-[#2A2A27] bg-white dark:bg-[#1A1A18] p-2 shadow-sm text-[#18181B] dark:text-[#F4F4F0]"
      >
        <div className="flex flex-col md:flex-row md:items-center md:divide-x md:divide-[#E6E2DA] dark:md:divide-[#2A2A27] gap-2 md:gap-0">
          {/* Quartier */}
          <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 min-w-0 md:min-w-[165px]">
            <MapPin className="h-4 w-4 text-[#D94E28] shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6860] dark:text-[#A19E95]">
                Quartier
              </span>
              <select
                value={quartier}
                onChange={(e) => setQuartier(e.target.value)}
                aria-label="Choisir un quartier"
                className="w-full bg-transparent text-xs font-semibold outline-none cursor-pointer border-0 p-0"
              >
                <option value="">Tout Alger</option>
                {ALGIERS_ZONES.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date */}
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 md:w-40">
            <Calendar className="h-4 w-4 text-[#6B6860] shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6860] dark:text-[#A19E95]">
                Date
              </span>
              <input
                type="date"
                value={date}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Date de réservation"
                className="w-full bg-transparent text-xs font-semibold tabular-nums outline-none border-0 p-0"
              />
            </div>
          </div>

          {/* Service */}
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 md:w-28">
            <Clock className="h-4 w-4 text-[#6B6860] shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6860] dark:text-[#A19E95]">
                Service
              </span>
              <select
                value={service}
                onChange={(e) => setService(e.target.value as "MIDI" | "SOIR")}
                aria-label="Service"
                className="w-full bg-transparent text-xs font-semibold outline-none cursor-pointer border-0 p-0"
              >
                <option value="SOIR">Soir</option>
                <option value="MIDI">Midi</option>
              </select>
            </div>
          </div>

          {/* Couverts */}
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 md:w-28">
            <Users className="h-4 w-4 text-[#6B6860] shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6860] dark:text-[#A19E95]">
                Couverts
              </span>
              <select
                value={covers}
                onChange={(e) => setCovers(e.target.value)}
                aria-label="Nombre de couverts"
                className="w-full bg-transparent text-xs font-semibold tabular-nums outline-none cursor-pointer border-0 p-0"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={String(n)}>
                    {n === 10 ? "10+" : `${n} pers.`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bouton Terracotta */}
          <div className="md:pl-2 pt-1 md:pt-0">
            <button
              type="submit"
              className="w-full md:w-auto rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] px-6 py-3.5 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer shrink-0"
            >
              Rechercher
            </button>
          </div>
        </div>
      </form>

      {/* Raccourcis discrets */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleNearMe}
          disabled={geoLoading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#1A1A18] hover:bg-[#F2EFE9] dark:hover:bg-[#22221F] border border-[#E6E2DA] dark:border-[#2A2A27] px-3 py-1.5 text-xs font-medium text-[#18181B] dark:text-[#F4F4F0] transition-colors cursor-pointer"
        >
          <Navigation className="h-3.5 w-3.5 text-[#2C4A3E] dark:text-[#4A7C68]" />
          <span>{geoLoading ? "Localisation..." : "Autour de moi"}</span>
        </button>

        {QUICK_PILLS.map((pill) => (
          <button
            key={pill.label}
            type="button"
            onClick={() => router.push(`/restaurants?${pill.param}`)}
            className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              pill.highlight
                ? "bg-[#D94E28]/10 hover:bg-[#D94E28] border-[#D94E28]/30 text-[#D94E28] hover:text-white"
                : "bg-white dark:bg-[#1A1A18] hover:bg-[#F2EFE9] dark:hover:bg-[#22221F] border-[#E6E2DA] dark:border-[#2A2A27] text-[#18181B] dark:text-[#F4F4F0]"
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>
    </div>
  );
}
