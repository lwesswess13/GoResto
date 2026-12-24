import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { RestaurantFilters } from "@/components/shared/RestaurantFilters";
import { FavoriteButton } from "@/components/shared/FavoriteButton";
import { calculateDistanceKm, formatDistanceLabel } from "@/lib/geo";
import { ALGIERS_WILAYA_CODE, expandAlgiersZoneTerms } from "@/lib/constants/algiers-zones";
import { Utensils, MapPin, ArrowRight, ShieldCheck, Star, Sparkles, Navigation, ShoppingBag } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meilleurs restaurants à Alger — Réserver en ligne",
  description:
    "Explorez et réservez les meilleurs restaurants à Alger : Hydra, Sidi Yahia, Ben Aknoun, El Biar, Alger Centre, Dely Ibrahim, Bab Ezzouar. Menus en DA et offres exclusives.",
  alternates: {
    canonical: "/restaurants",
  },
  openGraph: {
    title: "Meilleurs restaurants à Alger — GoResto",
    description:
      "Trouvez et réservez votre table à Alger par quartier, budget et disponibilité en direct.",
    type: "website",
    locale: "fr_DZ",
  },
};

interface RestaurantsPageProps {
  searchParams: Promise<{
    q?: string;
    quartier?: string;
    wilaya?: string;
    price?: string;
    rating?: string;
    promo?: string;
    tag?: string;
    lat?: string;
    lng?: string;
  }>;
}

async function RestaurantsContent({ searchParams }: RestaurantsPageProps) {
  const { q, quartier, wilaya, price, rating, promo, tag, lat, lng } = await searchParams;
  const userLat = lat ? parseFloat(lat) : null;
  const userLng = lng ? parseFloat(lng) : null;
  const hasGeo =
    userLat !== null &&
    userLng !== null &&
    Number.isFinite(userLat) &&
    Number.isFinite(userLng);

  let wilayasData: { code: string; nameFr: string }[] = [];
  let restaurants: Awaited<
    ReturnType<
      typeof prisma.restaurant.findMany<{
        include: {
          commune: { include: { wilaya: true } };
          photos: true;
          promotions: true;
        };
      }>
    >
  > = [];

  try {
    const now = new Date();
    const andConditions: Prisma.RestaurantWhereInput[] = [{ status: "ACTIVE" }];

    if (q) {
      const normalizedQ = q.toLowerCase().trim();
      const aliasRow = await prisma.searchAlias
        .findFirst({ where: { alias: normalizedQ, isActive: true } })
        .catch(() => null);
      const effectiveQ = aliasRow?.targetQuery ?? q;

      andConditions.push({
        OR: [
          { name: { contains: effectiveQ, mode: "insensitive" } },
          { descriptionFr: { contains: effectiveQ, mode: "insensitive" } },
          { neighborhood: { contains: effectiveQ, mode: "insensitive" } },
          { address: { contains: effectiveQ, mode: "insensitive" } },
        ],
      });
    }

    if (tag) {
      andConditions.push({
        OR: [
          { name: { contains: tag, mode: "insensitive" } },
          { descriptionFr: { contains: tag, mode: "insensitive" } },
          { neighborhood: { contains: tag, mode: "insensitive" } },
        ],
      });
    }

    if (quartier) {
      const terms = expandAlgiersZoneTerms(quartier);
      andConditions.push({
        OR: terms.flatMap((term) => [
          { neighborhood: { contains: term, mode: "insensitive" } },
          { address: { contains: term, mode: "insensitive" } },
          { commune: { nameFr: { contains: term, mode: "insensitive" } } },
        ]),
      });
    }

    // Phase de lancement : verrouillage sur Alger (16) par défaut
    const targetWilayaCode = wilaya || ALGIERS_WILAYA_CODE;
    andConditions.push({
      commune: {
        wilayaCode: targetWilayaCode,
      },
    });

    if (price) {
      const parsedPrice = parseInt(price, 10);
      if (Number.isFinite(parsedPrice)) {
        andConditions.push({ priceRange: parsedPrice });
      }
    }

    if (rating) {
      const minRatingVal = parseFloat(rating);
      if (Number.isFinite(minRatingVal)) {
        andConditions.push({ averageRating: { gte: minRatingVal } });
      }
    }

    if (promo === "1" || promo === "true") {
      andConditions.push({
        promotions: {
          some: {
            isActive: true,
            OR: [{ validUntil: null }, { validUntil: { gt: now } }],
          },
        },
      });
    }

    [wilayasData, restaurants] = await Promise.all([
      prisma.wilaya.findMany({
        orderBy: { code: "asc" },
        select: {
          code: true,
          nameFr: true,
        },
      }),
      prisma.restaurant.findMany({
        where: { AND: andConditions },
        include: {
          commune: {
            include: {
              wilaya: true,
            },
          },
          photos: {
            where: { isCover: true },
            take: 1,
          },
          promotions: {
            where: {
              isActive: true,
              OR: [{ validUntil: null }, { validUntil: { gt: now } }],
            },
            orderBy: { discountValue: "desc" },
            take: 1,
          },
        },
        orderBy: [{ averageRating: "desc" }, { name: "asc" }],
      }),
    ]);

    if (q && restaurants.length === 0) {
      void prisma.analyticsEvent
        .create({
          data: {
            eventType: "SEARCH_NO_RESULTS",
            path: "/restaurants",
            query: q.trim().slice(0, 120),
          },
        })
        .catch(() => {});
    }
  } catch {
    console.warn("[GoResto] Base de données inaccessible sur /restaurants.");
    wilayasData = [];
    restaurants = [];
  }

  const enrichedRestaurants = restaurants
    .map((r) => {
      const distanceKm =
        hasGeo && r.latitude !== null && r.longitude !== null
          ? calculateDistanceKm(userLat!, userLng!, r.latitude, r.longitude)
          : null;
      return { ...r, distanceKm };
    })
    .sort((a, b) => {
      if (hasGeo) {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
      }
      return 0;
    });

  const wilayas = wilayasData.map((w) => ({
    id: w.code,
    code: w.code,
    nameFr: w.nameFr,
  }));

  return (
    <div className="space-y-8">
      <RestaurantFilters wilayas={wilayas} />

      <div>
        <div className="mb-4 flex items-center justify-between text-xs text-[var(--muted-foreground)]">
          <span>
            {enrichedRestaurants.length} établissement(s) trouvé(s)
            {hasGeo ? " • Triés par proximité" : ""}
          </span>
        </div>

        {enrichedRestaurants.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] p-12 text-center">
            <Utensils className="h-10 w-10 text-[var(--muted-foreground)] opacity-40" />
            <h3 className="mt-4 text-base font-semibold text-[var(--foreground)]">
              Aucun restaurant ne correspond à votre recherche
            </h3>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">
              Essayez de modifier vos critères ou de réinitialiser les filtres.
            </p>
            <Link
              href="/restaurants"
              className="mt-4 inline-flex items-center rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] px-4 py-2.5 text-xs font-bold text-white transition-colors"
            >
              Réinitialiser les filtres
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {enrichedRestaurants.map((resto) => {
              const activePromo = resto.promotions[0];
              const displayRating =
                resto.averageRating > 0
                  ? resto.averageRating
                  : resto.googleRating ?? 0;

              return (
                <Link
                  key={resto.id}
                  href={`/restaurant/${resto.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-card shadow-sm transition-all hover:shadow-md"
                >
                  {/* Image */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                    {resto.photos[0] ? (
                      <Image
                        src={resto.photos[0].url}
                        alt={`${resto.name} — Restaurant à ${resto.commune.nameFr}, Alger`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-red-50 to-orange-50 text-[var(--primary)] dark:from-zinc-900 dark:to-zinc-800">
                        <Utensils className="h-10 w-10 opacity-40" />
                      </div>
                    )}

                    {/* Badges en haut : Promo + Favori */}
                    <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2">
                      {activePromo ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#D94E28] px-2.5 py-1 text-[11px] font-bold text-white">
                          <Sparkles className="h-3 w-3" />
                          {activePromo.discountType === "PERCENT"
                            ? `-${activePromo.discountValue}%`
                            : `-${activePromo.discountValue} DA`}
                        </span>
                      ) : (
                        <span />
                      )}
                      <FavoriteButton restaurantId={resto.id} />
                    </div>

                    {/* Badges en bas : Budget + Note + Distance */}
                    <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                        {"$".repeat(resto.priceRange)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {resto.distanceKm !== null && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-600/90 px-2 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
                            <Navigation className="h-3 w-3" />
                            {formatDistanceLabel(resto.distanceKm)}
                          </span>
                        )}
                        {displayRating > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-black/65 px-2 py-1 text-xs font-bold text-amber-400 backdrop-blur-sm">
                            <Star className="h-3 w-3 fill-amber-400" />
                            {displayRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Détails */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                        <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                        <span>
                          {resto.neighborhood ? `${resto.neighborhood}, ` : ""}
                          {resto.commune.nameFr} {`(${resto.commune.wilaya.nameFr})`}
                        </span>
                      </div>

                      <h2 className="mt-2 text-lg font-bold text-[var(--foreground)] group-hover:text-[var(--primary)]">
                        {resto.name}
                      </h2>

                      {resto.hasClickAndCollect && (
                        <div className="mt-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              resto.isTakeawayPaused
                                ? "bg-zinc-500/10 text-[var(--muted-foreground)] border border-zinc-500/20"
                                : "bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/25"
                            }`}
                          >
                            <ShoppingBag className="h-2.5 w-2.5" />
                            {resto.isTakeawayPaused
                              ? "À emporter en pause"
                              : "Click & Collect disponible"}
                          </span>
                        </div>
                      )}

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
                        {resto.descriptionFr}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-medium">
                      <span className="text-[var(--muted-foreground)] truncate max-w-[160px]">
                        {resto.address}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] shrink-0">
                        Voir la carte & réserver
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function RestaurantsSkeleton() {
  return (
    <div className="space-y-8">
      <div className="h-16 w-full animate-pulse rounded-2xl bg-[var(--muted)]" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-card">
            <div className="aspect-[16/10] w-full animate-pulse bg-[var(--muted)]" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--muted)]" />
              <div className="h-6 w-3/4 animate-pulse rounded bg-[var(--muted)]" />
              <div className="h-4 w-full animate-pulse rounded bg-[var(--muted)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function RestaurantsCatalogPage(props: RestaurantsPageProps) {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">
          Explorer les restaurants
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Filtrez par quartier, spécialité, budget ou offres.
        </p>
      </div>

      <div className="mt-8">
        <Suspense fallback={<RestaurantsSkeleton />}>
          <RestaurantsContent {...props} />
        </Suspense>
      </div>
    </div>
  );
}
