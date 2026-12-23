"use client";

import React from "react";

export interface QrCategoryTab {
  id: string;
  nameFr: string;
}

interface MenuCategoryTabsProps {
  categories: QrCategoryTab[];
  activeCategoryId: string;
  onSelect: (categoryId: string) => void;
}

export function MenuCategoryTabs({
  categories,
  activeCategoryId,
  onSelect,
}: MenuCategoryTabsProps) {
  return (
    <div className="sticky top-[57px] z-20 border-b border-white/5 bg-[#0F0E0D]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center gap-2 overflow-x-auto no-scrollbar px-4 py-3">
        {categories.map((cat) => {
          const active = cat.id === activeCategoryId;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelect(cat.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D] shadow-md shadow-amber-500/20"
                  : "border border-white/10 bg-[#1A1715] text-[#A8A095] hover:text-[#F6F2EB]"
              }`}
            >
              {cat.nameFr}
            </button>
          );
        })}
      </div>
    </div>
  );
}
