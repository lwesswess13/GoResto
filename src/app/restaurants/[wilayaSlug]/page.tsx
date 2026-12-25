import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { MapPin, Utensils, ArrowRight } from "lucide-react";

interface CityRestaurantsPageProps {
  params: Promise<{
    wilayaSlug: string;
  }>;
}

export async function generateMetadata({
  params,
}: CityRestaurantsPageProps): Promise<Metadata> {
  const { wilayaSlug } = await params;
  const label = wilayaSlug.charAt(0).toUpperCase() + wilayaSlug.slice(1).toLowerCase();
  return {
    title: `Meilleurs restaurants à ${label} — Réserver en ligne`,
    description: `Découvrez et réservez les meilleurs restaurants à ${label} sur GoResto Algérie : disponibilités en direct et menus en DA.`,
  };
}

export default async function CityRestaurantsPage({
  params,
}: CityRestaurantsPageProps) {
  const { wilayaSlug } = await params;
  const normalized = wilayaSlug.toLowerCase();

  const codeMap: Record<string, string> = {
    alger: "16",
  };

  const wilayaCode = codeMap[normalized];
  if (!wilayaCode) {
    notFound();
  }

  const wilaya = await prisma.wilaya.findUnique({
    where: { code: wilayaCode },
  });

  if (!wilaya) {
    notFound();
  }

  const restaurants = await prisma.restaurant.findMany({
    where: {
      status: "ACTIVE",
      commune: { wilayaCode: wilaya.code },
    },
    include: {
      commune: true,
      photos: { where: { isCover: true }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="container mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[var(--border)] pb-6">
        <h1 className="text-3xl font-extrabold text-[var(--foreground)] tracking-tight">
          Restaurants à {wilaya.nameFr}
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Réservez votre table dans la Wilaya de {wilaya.nameFr} ({wilaya.code}).
        </p>
      </div>

      {restaurants.length === 0 ? (
        <div className="bg-[var(--card)] border border-[var(--border)] p-12 rounded-2xl text-center space-y-3">
          <Utensils className="h-8 w-8 text-[var(--muted-foreground)] mx-auto opacity-40" />
          <p className="text-sm font-semibold">Aucun établissement répertorié pour le moment à {wilaya.nameFr}.</p>
          <Link
            href="/restaurants"
            className="text-xs text-[#D94E28] font-bold hover:underline inline-block"
          >
            Voir tous les restaurants disponibles
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((resto) => (
            <Link
              key={resto.id}
              href={`/restaurant/${resto.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] transition-shadow hover:shadow-md"
            >
              <div className="aspect-[16/10] bg-zinc-800 relative overflow-hidden">
                {resto.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resto.photos[0].url}
                    alt={resto.name}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-zinc-600">
                    <Utensils className="h-8 w-8 opacity-40" />
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-col justify-between flex-1">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                    <MapPin className="h-3.5 w-3.5 text-[#D94E28]" />
                    <span>{resto.commune.nameFr}</span>
                  </div>
                  <h3 className="font-bold text-base text-[var(--foreground)] mt-1.5 group-hover:text-[#D94E28] transition-colors">
                    {resto.name}
                  </h3>
                </div>
                <div className="pt-4 border-t border-[var(--border)] mt-4 flex justify-between items-center text-xs">
                  <span className="font-mono text-[#D94E28] font-bold">
                    {"DA ".repeat(resto.priceRange).trim()}
                  </span>
                  <span className="text-[#D94E28] font-semibold flex items-center gap-1">
                    Réserver <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
