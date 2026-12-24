"use client";

import React from "react";
import Link from "next/link";
import {
  Percent,
  Clock,
  Sun,
  Users,
  Sandwich,
  Sparkles,
  Flame,
  Coffee,
} from "lucide-react";

interface EnvieChip {
  id: string;
  label: string;
  href: string;
  highlight?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const ENVIE_CHIPS: EnvieChip[] = [
  {
    id: "promos",
    label: "Promos jusqu'à -30%",
    href: "/restaurants?promo=true",
    highlight: true,
    icon: Percent,
  },
  {
    id: "open",
    label: "Ouvert maintenant",
    href: "/restaurants?open=now",
    icon: Clock,
  },
  {
    id: "terrasse",
    label: "Terrasse",
    href: "/restaurants?q=terrasse",
    icon: Sun,
  },
  {
    id: "famille",
    label: "En famille",
    href: "/restaurants?q=famille",
    icon: Users,
  },
  {
    id: "burgers",
    label: "Burgers & Street Food",
    href: "/restaurants?q=burger",
    icon: Sandwich,
  },
  {
    id: "gastro",
    label: "Gastronomique",
    href: "/restaurants?q=gastronomique",
    icon: Sparkles,
  },
  {
    id: "traditionnel",
    label: "Traditionnel",
    href: "/restaurants?q=traditionnel",
    icon: Flame,
  },
  {
    id: "cafe",
    label: "Café & Brunch",
    href: "/restaurants?q=brunch",
    icon: Coffee,
  },
];

export function CategoryChips() {
  return (
    <section
      aria-label="Raccourcis par envie"
      className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {ENVIE_CHIPS.map((chip) => {
          const Icon = chip.icon;
          return (
            <Link
              key={chip.id}
              href={chip.href}
              className={`group inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                chip.highlight
                  ? "border-amber-500/45 bg-amber-500/10 text-amber-300 hover:border-[#F59E0B] hover:bg-amber-500/20"
                  : "border-border bg-card text-foreground hover:border-amber-500/35 hover:text-amber-300"
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 transition-colors ${
                  chip.highlight
                    ? "text-[#F59E0B]"
                    : "text-muted-foreground group-hover:text-[#F59E0B]"
                }`}
              />
              <span>{chip.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
