"use client";

import React from "react";
import { Plus, Utensils } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";

export interface QrDishItem {
  id: string;
  nameFr: string;
  description: string | null;
  priceDZD: number;
  imageUrl: string | null;
  isAvailable: boolean;
  variants: {
    id: string;
    name: string;
    priceDeltaDZD: number;
    isDefault: boolean;
    isAvailable: boolean;
  }[];
  modifierGroups: {
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    isRequired: boolean;
    options: {
      id: string;
      name: string;
      priceDeltaDZD: number;
      isAvailable: boolean;
    }[];
  }[];
}

interface DishCardProps {
  dish: QrDishItem;
  onAdd: (dish: QrDishItem) => void;
}

export function DishCard({ dish, onAdd }: DishCardProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3.5 rounded-2xl border p-3.5 transition-colors ${
        dish.isAvailable
          ? "border-white/5 bg-[#1A1715] hover:border-amber-500/25"
          : "border-white/5 bg-[#1A1715]/50 opacity-60"
      }`}
    >
      {/* Photo */}
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#12100E]">
        {dish.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dish.imageUrl}
            alt={dish.nameFr}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-amber-500/25">
            <Utensils className="h-6 w-6" />
          </div>
        )}
        {!dish.isAvailable && (
          <span className="absolute inset-x-1 bottom-1 rounded bg-zinc-900/90 py-0.5 text-center text-[9px] font-extrabold uppercase text-zinc-300">
            Épuisé
          </span>
        )}
      </div>

      {/* Infos */}
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="truncate text-sm font-bold text-[#F6F2EB]">{dish.nameFr}</h3>
        {dish.description && (
          <p className="line-clamp-2 text-xs text-[#A8A095] leading-snug">
            {dish.description}
          </p>
        )}
        <p className="text-xs font-extrabold text-[#F59E0B] tabular-nums">
          {formatDZD(dish.priceDZD)}
        </p>
      </div>

      {/* Bouton + safran */}
      <button
        type="button"
        disabled={!dish.isAvailable}
        onClick={() => onAdd(dish)}
        aria-label={`Ajouter ${dish.nameFr}`}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all ${
          dish.isAvailable
            ? "bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D] shadow-md shadow-amber-500/20 hover:brightness-110 active:scale-95 cursor-pointer"
            : "cursor-not-allowed bg-zinc-800 text-zinc-600"
        }`}
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
      </button>
    </div>
  );
}
