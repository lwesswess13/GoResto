"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

const STORAGE_KEY = "goresto_favorites";

export function readFavoriteIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

interface FavoriteButtonProps {
  restaurantId: string;
  className?: string;
}

export function FavoriteButton({ restaurantId, className = "" }: FavoriteButtonProps) {
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    const sync = () => setIsFav(readFavoriteIds().includes(restaurantId));
    sync();
    window.addEventListener("goresto:favorites-changed", sync);
    return () => window.removeEventListener("goresto:favorites-changed", sync);
  }, [restaurantId]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const current = readFavoriteIds();
    const next = current.includes(restaurantId)
      ? current.filter((id) => id !== restaurantId)
      : [...current, restaurantId];

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setIsFav(next.includes(restaurantId));
    window.dispatchEvent(new Event("goresto:favorites-changed"));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
      title={isFav ? "Retirer des favoris" : "Sauvegarder en favori"}
      className={`p-2 rounded-full backdrop-blur-md transition-all ${
        isFav
          ? "bg-[#D94E28] text-white shadow-md scale-105"
          : "bg-black/50 text-white hover:bg-black/70"
      } ${className}`}
    >
      <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
    </button>
  );
}
