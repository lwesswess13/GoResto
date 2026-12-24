import Link from "next/link";
import { Suspense } from "react";
import prisma from "@/lib/prisma";
import { HeroSearch } from "@/components/home/HeroSearch";
import { CategoryChips } from "@/components/home/CategoryChips";
import {
  RestaurantCard,
  HomeRestaurantCardDTO,
} from "@/components/home/RestaurantCard";
import { TrustBar } from "@/components/home/TrustBar";
import { ProTeaserSection } from "@/components/home/ProTeaserSection";
import { ALGIERS_WILAYA_CODE } from "@/lib/algiers";
import { ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

const ALGIERS_MOCK_RESTAURANTS: HomeRestaurantCardDTO[] = [
  {
    id: "mock-dar-safran",
    name: "Dar Safran",
    slug: "dar-safran-hydra",
    descriptionFr: "Cuisine méditerranéenne & grillades au feu de bois sur terrasse.",
    cuisineLabel: "Méditerranéen & Grill",
    neighborhood: "Hydra",
    communeName: "Hydra",
    wilayaName: "Alger",
    priceRange: 3,
    averageRating: 4.9,
    googleRating: 4.8,
    reviewsCount: 142,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: "-20%",
    quickSlots: ["19:30", "20:00", "20:30"],
  },
  {
    id: "mock-bistro-yahia",
    name: "Le Comptoir de Sidi Yahia",
    slug: "le-comptoir-sidi-yahia",
    descriptionFr: "Bistronomie algéroise, viandes maturées et desserts maison.",
    cuisineLabel: "Bistronomie",
    neighborhood: "Sidi Yahia",
    communeName: "Hydra",
    wilayaName: "Alger",
    priceRange: 3,
    averageRating: 4.8,
    googleRating: 4.7,
    reviewsCount: 98,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: "-30%",
    quickSlots: ["19:30", "20:30", "21:30"],
  },
  {
    id: "mock-terrasse-elbiar",
    name: "La Terrasse d'El Biar",
    slug: "la-terrasse-el-biar",
    descriptionFr: "Vue panoramique sur la baie, cuisine du marché et tajines.",
    cuisineLabel: "Traditionnel & Terrasse",
    neighborhood: "El Biar",
    communeName: "El Biar",
    wilayaName: "Alger",
    priceRange: 2,
    averageRating: 4.7,
    googleRating: 4.7,
    reviewsCount: 76,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: null,
    quickSlots: ["19:30", "20:00", "21:00"],
  },
  {
    id: "mock-casbah-table",
    name: "Table El-Djazair",
    slug: "table-el-djazair-alger-centre",
    descriptionFr: "Recettes ancestrales revisitées au cœur d'Alger-Centre.",
    cuisineLabel: "Gastronomique Algérien",
    neighborhood: "Alger-Centre",
    communeName: "Alger Centre",
    wilayaName: "Alger",
    priceRange: 3,
    averageRating: 4.9,
    googleRating: 4.8,
    reviewsCount: 115,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: "-15%",
    quickSlots: ["12:30", "19:30", "20:30"],
  },
  {
    id: "mock-smash-dely",
    name: "Braises & Smash Dely",
    slug: "braises-smash-dely-ibrahim",
    descriptionFr: "Burgers artisanaux, frites maison et milkshakes à Dely Ibrahim.",
    cuisineLabel: "Burgers & Street Food",
    neighborhood: "Dely Ibrahim",
    communeName: "Dely Ibrahim",
    wilayaName: "Alger",
    priceRange: 1,
    averageRating: 4.6,
    googleRating: 4.6,
    reviewsCount: 64,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: "-25%",
    quickSlots: ["19:30", "20:00", "20:30"],
  },
  {
    id: "mock-matin-benaknoun",
    name: "Atelier Brunch Ben Aknoun",
    slug: "atelier-brunch-ben-aknoun",
    descriptionFr: "Café de spécialité, viennoiseries chaudes et assiettes brunch.",
    cuisineLabel: "Café & Brunch",
    neighborhood: "Ben Aknoun",
    communeName: "Ben Aknoun",
    wilayaName: "Alger",
    priceRange: 2,
    averageRating: 4.8,
    googleRating: 4.8,
    reviewsCount: 89,
    coverUrl: "/images/home/hero-algiers.jpg",
    promoLabel: null,
    quickSlots: ["10:30", "12:00", "13:30"],
  },
];

function computeTodayQuickSlots(
  hourConfig?: {
    isClosed: boolean;
    lunchOpen: string | null;
    dinnerOpen: string | null;
  } | null
): string[] {
  if (hourConfig?.isClosed) {
    return ["12:30", "19:30", "20:30"];
  }
  const slots: string[] = [];
  if (hourConfig?.lunchOpen) {
    slots.push("12:30");
  }
  if (hourConfig?.dinnerOpen) {
    slots.push("19:30", "20:00", "20:30");
  }
  if (slots.length === 0) {
    return ["19:30", "20:00", "20:30"];
  }
  return slots.slice(0, 3);
}

async function AlgiersGemsSection() {
  const todayDayOfWeek = new Date().getDay();
  const now = new Date();
  let cards: HomeRestaurantCardDTO[] = [];

  try {
    const restaurants = await prisma.restaurant.findMany({
      where: {
        status: "ACTIVE",
        commune: { wilayaCode: ALGIERS_WILAYA_CODE },
      },
      take: 6,
      orderBy: [{ averageRating: "desc" }, { reviewsCount: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        descriptionFr: true,
        neighborhood: true,
        priceRange: true,
        averageRating: true,
        googleRating: true,
        reviewsCount: true,
        hasClickAndCollect: true,
        isTakeawayPaused: true,
        commune: {
          select: {
            nameFr: true,
            wilaya: { select: { nameFr: true } },
          },
        },
        photos: {
          where: { isCover: true },
          take: 1,
          select: { url: true },
        },
        hours: {
          where: { dayOfWeek: todayDayOfWeek },
          take: 1,
          select: { isClosed: true, lunchOpen: true, dinnerOpen: true },
        },
        promoSlots: {
          where: {
            dayOfWeek: todayDayOfWeek,
            isActive: true,
          },
          orderBy: { discountPercent: "desc" },
          take: 1,
          select: { discountPercent: true },
        },
        promotions: {
          where: {
            isActive: true,
            OR: [{ validUntil: null }, { validUntil: { gt: now } }],
          },
          orderBy: { discountValue: "desc" },
          take: 1,
          select: { discountType: true, discountValue: true },
        },
      },
    });

    cards = restaurants.map((r) => {
      const slotPromo = r.promoSlots[0];
      const promo = r.promotions[0];
      const promoLabel = slotPromo
        ? `-${slotPromo.discountPercent}%`
        : promo
          ? promo.discountType === "PERCENT"
            ? `-${promo.discountValue}%`
            : `-${promo.discountValue} DA`
          : null;

      return {
        id: r.id,
        name: r.name,
        slug: r.slug,
        descriptionFr: r.descriptionFr,
        neighborhood: r.neighborhood,
        communeName: r.commune.nameFr,
        wilayaName: r.commune.wilaya.nameFr,
        priceRange: r.priceRange,
        averageRating: r.averageRating,
        googleRating: r.googleRating,
        reviewsCount: r.reviewsCount,
        coverUrl: r.photos[0]?.url ?? null,
        promoLabel,
        quickSlots: computeTodayQuickSlots(r.hours[0]),
        hasClickAndCollect: r.hasClickAndCollect,
        isTakeawayPaused: r.isTakeawayPaused,
      };
    });
  } catch {
    cards = [];
  }

  const displayedCards = cards.length > 0 ? cards : ALGIERS_MOCK_RESTAURANTS;

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {displayedCards.map((resto) => (
        <RestaurantCard key={resto.id} resto={resto} />
      ))}
    </div>
  );
}

function AlgiersGemsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-[#24201D]" />
          <div className="space-y-3 p-5">
            <div className="h-4 w-2/3 animate-pulse rounded bg-[#24201D]" />
            <div className="h-3.5 w-1/2 animate-pulse rounded bg-[#24201D]" />
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="h-8 animate-pulse rounded-xl bg-[#24201D]" />
              <div className="h-8 animate-pulse rounded-xl bg-[#24201D]" />
              <div className="h-8 animate-pulse rounded-xl bg-[#24201D]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* 1. Hero Section Immersive + Barre de Recherche Flottante */}
      <HeroSearch />

      {/* 2. Bandeau de Raccourcis par « Envie » */}
      <CategoryChips />

      {/* 3. Section « Les pépites à Alger » */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Les pépites à{" "}
              <span className="bg-gradient-to-r from-[#F59E0B] to-[#EA580C] bg-clip-text text-transparent">
                Alger
              </span>
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              Tables disponibles ce soir, sélectionnées pour leur accueil et leur cuisine.
            </p>
          </div>

          <Link
            href="/restaurants"
            className="inline-flex shrink-0 items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F59E0B] transition-colors hover:text-[#EA580C]"
          >
            <span>Tout voir</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <Suspense fallback={<AlgiersGemsSkeleton />}>
          <AlgiersGemsSection />
        </Suspense>
      </section>

      {/* 4. Bandeau de Réassurance Locale */}
      <TrustBar />

      {/* 5. Section roulante & Appel à l'action Restaurateurs */}
      <ProTeaserSection />
    </div>
  );
}
