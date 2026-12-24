"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, RotateCcw, Navigation, Sparkles, Star } from "lucide-react";
import { ALGIERS_NEIGHBORHOODS } from "@/lib/algiers";

interface WilayaOption {
  id: string;
  code: string;
  nameFr: string;
}

interface RestaurantFiltersProps {
  wilayas?: WilayaOption[];
}

const CUISINE_OCCASION_TAGS = [
  "Algérien",
  "Grillades",
  "Poisson",
  "Italien",
  "Libanais",
  "Burger",
  "Famille",
  "Terrasse",
  "Vue mer",
  "Affaires",
];

export function RestaurantFilters({}: RestaurantFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [selectedQuartier, setSelectedQuartier] = useState(searchParams.get("quartier") || "");
  const [selectedPrice, setSelectedPrice] = useState(searchParams.get("price") || "");
  const [minRating, setMinRating] = useState(searchParams.get("rating") || "");
  const [onlyPromo, setOnlyPromo] = useState(
    searchParams.get("promo") === "1" || searchParams.get("promo") === "true"
  );
  const [selectedTag, setSelectedTag] = useState(searchParams.get("tag") || "");
  const [geoCoords, setGeoCoords] = useState<{ lat: string; lng: string } | null>(
    searchParams.get("lat") && searchParams.get("lng")
      ? { lat: searchParams.get("lat")!, lng: searchParams.get("lng")! }
      : null
  );
  const [geoLoading, setGeoLoading] = useState(false);

  function pushParams(overrides: {
    q?: string;
    quartier?: string;
    price?: string;
    rating?: string;
    promo?: boolean;
    tag?: string;
    geo?: { lat: string; lng: string } | null;
  }) {
    const qVal = overrides.q !== undefined ? overrides.q : query;
    const quartierVal = overrides.quartier !== undefined ? overrides.quartier : selectedQuartier;
    const pVal = overrides.price !== undefined ? overrides.price : selectedPrice;
    const rVal = overrides.rating !== undefined ? overrides.rating : minRating;
    const promoVal = overrides.promo !== undefined ? overrides.promo : onlyPromo;
    const tagVal = overrides.tag !== undefined ? overrides.tag : selectedTag;
    const gVal = overrides.geo !== undefined ? overrides.geo : geoCoords;

    const params = new URLSearchParams();
    if (qVal.trim()) params.set("q", qVal.trim());
    if (quartierVal) params.set("quartier", quartierVal);
    if (pVal) params.set("price", pVal);
    if (rVal) params.set("rating", rVal);
    if (promoVal) params.set("promo", "1");
    if (tagVal) params.set("tag", tagVal);
    if (gVal) {
      params.set("lat", gVal.lat);
      params.set("lng", gVal.lng);
    }

    startTransition(() => {
      const queryString = params.toString();
      router.push(`${pathname}${queryString ? `?${queryString}` : ""}`);
    });
  }

  function handleNearMe() {
    if (geoCoords) {
      setGeoCoords(null);
      pushParams({ geo: null });
      return;
    }
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextGeo = {
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        };
        setGeoCoords(nextGeo);
        setGeoLoading(false);
        pushParams({ geo: nextGeo });
      },
      () => {
        setGeoLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  function handleReset() {
    setQuery("");
    setSelectedQuartier("");
    setSelectedPrice("");
    setMinRating("");
    setOnlyPromo(false);
    setSelectedTag("");
    setGeoCoords(null);
    startTransition(() => {
      router.push(pathname);
    });
  }

  const hasActiveFilters =
    Boolean(query) ||
    Boolean(selectedQuartier) ||
    Boolean(selectedPrice) ||
    Boolean(minRating) ||
    onlyPromo ||
    Boolean(selectedTag) ||
    Boolean(geoCoords);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-card p-4 shadow-sm space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {/* Recherche textuelle */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushParams({ q: query });
          }}
          className="relative flex-1 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un restaurant, un plat ou un quartier..."
              className="w-full rounded-xl border border-[var(--border)] bg-background py-2.5 pl-10 pr-4 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none transition-colors focus:border-[var(--primary)] dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="shrink-0 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] px-3.5 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            Filtrer
          </button>
        </form>

        {/* Sélecteur de Quartier (Alger) */}
        <div className="w-full md:w-48">
          <select
            value={selectedQuartier}
            onChange={(e) => {
              setSelectedQuartier(e.target.value);
              pushParams({ quartier: e.target.value });
            }}
            className="w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2.5 text-xs text-[var(--foreground)] outline-none transition-colors focus:border-[var(--primary)] dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Tous les quartiers</option>
            {ALGIERS_NEIGHBORHOODS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>

        {/* Sélecteur de budget */}
        <div className="w-full md:w-52">
          <select
            value={selectedPrice}
            onChange={(e) => {
              setSelectedPrice(e.target.value);
              pushParams({ price: e.target.value });
            }}
            className="w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2.5 text-xs text-[var(--foreground)] outline-none transition-colors focus:border-[var(--primary)] dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Tous les budgets</option>
            <option value="1">Économique (&lt; 1 500 DA)</option>
            <option value="2">Moyen (1 500 - 3 000 DA)</option>
            <option value="3">Confort (3 000 - 5 000 DA)</option>
            <option value="4">Gastronomique (&gt; 5 000 DA)</option>
          </select>
        </div>

        {/* Note minimale */}
        <div className="w-full md:w-36">
          <select
            value={minRating}
            onChange={(e) => {
              setMinRating(e.target.value);
              pushParams({ rating: e.target.value });
            }}
            className="w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2.5 text-xs text-[var(--foreground)] outline-none transition-colors focus:border-[var(--primary)] dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="">Toutes notes</option>
            <option value="4">4★ et +</option>
            <option value="4.5">4.5★ et +</option>
          </select>
        </div>
      </div>

      {/* Ligne 2 : Actions rapides (Autour de moi, Offres exclusives, Tags cuisine/occasion) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleNearMe}
          disabled={geoLoading}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors ${
            geoCoords
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-background text-[var(--foreground)] border-[var(--border)] hover:border-blue-500"
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          {geoLoading ? "Localisation..." : geoCoords ? "Autour de moi ✓" : "Autour de moi"}
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !onlyPromo;
            setOnlyPromo(next);
            pushParams({ promo: next });
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition-colors ${
            onlyPromo
              ? "bg-[#D94E28] text-white border-[#D94E28]"
              : "bg-background text-[var(--foreground)] border-[var(--border)] hover:border-[#D94E28]"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Offres exclusives
        </button>

        {CUISINE_OCCASION_TAGS.map((tag) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => {
                const nextTag = active ? "" : tag;
                setSelectedTag(nextTag);
                pushParams({ tag: nextTag });
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                active
                  ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900"
                  : "bg-background text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]"
              }`}
            >
              {tag}
            </button>
          );
        })}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] ml-auto"
          >
            <RotateCcw className="h-3 w-3" />
            Effacer
          </button>
        )}
      </div>

      {isPending && (
        <div className="text-[11px] font-medium text-[var(--primary)] animate-pulse flex items-center gap-1.5">
          <Star className="h-3 w-3" />
          Actualisation des restaurants...
        </div>
      )}
    </div>
  );
}
