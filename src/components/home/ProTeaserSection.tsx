"use client";

import React, { useRef } from "react";
import Link from "next/link";
import {
  Store,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ShieldCheck,
  Receipt,
  Percent,
  UserCheck,
  Smartphone,
  ArrowUpRight,
} from "lucide-react";

interface ProFeatureCard {
  badge: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRO_FEATURES: ProFeatureCard[] = [
  {
    badge: "Salle 2D",
    title: "Plan de salle & rotation en direct",
    description:
      "Suivez vos tables libres, réservées ou occupées en un coup d'œil, combinez deux tables pour les grands groupes et optimisez chaque service.",
    icon: LayoutGrid,
  },
  {
    badge: "Anti-No-Show",
    title: "Score de fiabilité client (sans CB)",
    description:
      "Identifiez les clients assidus ou à risque avant le service et activez la confirmation manuelle pour les groupes ou scores faibles.",
    icon: ShieldCheck,
  },
  {
    badge: "POS & KDS",
    title: "Caisse tactile & écran cuisine liés",
    description:
      "Le ticket s'ouvre automatiquement dès l'arrivée du client, part en cuisine par station et se clôture jusqu'au rapport Z journalier.",
    icon: Receipt,
  },
  {
    badge: "Heures creuses",
    title: "Promos dynamiques appliquées au POS",
    description:
      "Créez des créneaux -15% à -30% limités en couverts pour remplir vos heures calmes. La remise est calculée sans erreur sur l'addition.",
    icon: Percent,
  },
  {
    badge: "CRM & Fidélité",
    title: "Fiches habitués & réseau GoPoints",
    description:
      "Mémorisez allergies, table préférée et panier moyen de vos clients, tout en profitant du programme de points inter-restaurants.",
    icon: UserCheck,
  },
  {
    badge: "Marque blanche",
    title: "Lien direct bio Instagram & Google",
    description:
      "Intégrez votre widget de réservation personnalisé sur votre site ou en bio sociale, sans commission sur vos propres clients.",
    icon: Smartphone,
  },
];

export function ProTeaserSection() {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByCard = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.min(340, el.clientWidth * 0.85);
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  return (
    <section
      aria-label="Découvrir GoResto Pro pour les restaurateurs"
      className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-amber-500/15 bg-card p-6 sm:p-9 space-y-7">
        {/* En-tête + Contrôles de défilement + CTA */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-500/25 bg-amber-500/10 text-[#F59E0B]">
              <Store className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
                Vous tenez un restaurant à Alger ?
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Remplissez votre salle et pilotez vos services avec GoResto.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            {/* Boutons Précédent / Suivant */}
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollByCard("prev")}
                aria-label="Fonctionnalité précédente"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-amber-500/40 hover:text-[#F59E0B] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByCard("next")}
                aria-label="Fonctionnalité suivante"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-amber-500/40 hover:text-[#F59E0B] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Link
              href="/devenir-partenaire"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F59E0B]/60 px-5 py-2.5 text-sm font-bold text-[#F59E0B] transition-all duration-200 hover:border-transparent hover:bg-gradient-to-r hover:from-[#F59E0B] hover:to-[#EA580C] hover:text-[#0F0E0D]"
            >
              <span>Découvrir GoResto Pro</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Section roulante horizontale (snap scroll) */}
        <div
          ref={trackRef}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
        >
          {PRO_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="snap-start shrink-0 w-[82%] sm:w-[300px] rounded-2xl border border-border bg-card p-5 transition-colors hover:border-amber-500/30 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-[#F59E0B]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {feat.badge}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-foreground">
                    {feat.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {feat.description}
                  </p>
                </div>

                <Link
                  href="/devenir-partenaire"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F59E0B] hover:text-[#EA580C] transition-colors"
                >
                  <span>En savoir plus</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
