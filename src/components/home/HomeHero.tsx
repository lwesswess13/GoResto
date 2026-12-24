import Image from "next/image";
import { QuickSearchFilter, HomeWilayaOption } from "./QuickSearchFilter";
import { Check } from "lucide-react";

interface HomeHeroProps {
  wilayas?: HomeWilayaOption[];
  activeRestaurantsCount?: number;
}

export function HomeHero({ wilayas = [] }: HomeHeroProps) {
  return (
    <section className="bg-[#FAF8F5] dark:bg-[#121211] text-[#18181B] dark:text-[#F4F4F0] border-b border-[#E6E2DA] dark:border-[#2A2A27]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Colonne gauche : Typographie forte & Pilule Unifiée */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-4">
              <h1 className="text-4xl font-extrabold tracking-tight text-[#18181B] dark:text-[#F4F4F0] sm:text-5xl lg:text-[56px] leading-[1.06]">
                Réservez votre table à{" "}
                <span className="text-[#D94E28]">Alger</span>.
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-[#6B6860] dark:text-[#A19E95] leading-relaxed">
                Disponibilités en direct, cartes en DA et confirmation immédiate. Sans carte bancaire.
              </p>
            </div>

            <QuickSearchFilter wilayas={wilayas} />
          </div>

          {/* Colonne droite : Photographie éditoriale + Carte flottante en verre dépoli */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl border border-[#E6E2DA] dark:border-[#2A2A27] bg-[#1A1A18] overflow-hidden aspect-[4/3] lg:aspect-[4/5]">
              <Image
                src="/images/home/hero-algiers.jpg"
                alt="Table méditerranéenne dressée pour le service du soir à Alger"
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

              {/* Carte flottante translucide en bas à gauche */}
              <div className="absolute left-4 bottom-4 sm:left-5 sm:bottom-5 max-w-xs rounded-xl border border-white/10 bg-[#1A1A18]/85 backdrop-blur-md px-4 py-3 flex items-center gap-3 text-[#FAF8F5]">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#4A7C68] text-white shrink-0">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    Hydra • Table confirmée
                  </p>
                  <p className="text-[11px] text-[#FAF8F5]/80 tabular-nums">
                    20:30 • 2 couverts
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
