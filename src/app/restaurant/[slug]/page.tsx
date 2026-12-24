import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { RestaurantJsonLd } from "@/components/shared/RestaurantJsonLd";
import {
  MapPin,
  Phone,
  Clock,
  Utensils,
  ShieldCheck,
  Star,
  Users,
  ChevronLeft,
  Sparkles,
  Share2,
  Navigation,
  ShoppingBag,
} from "lucide-react";
import { RestaurantReviewsSection } from "@/components/reviews/RestaurantReviewsSection";
import { FavoriteButton } from "@/components/shared/FavoriteButton";
import { ReportModalButton } from "@/components/shared/ReportModalButton";
import { ReservationCard } from "@/components/shared/ReservationCard";
import { getRestaurantOpenStatus } from "@/lib/restaurant-hours";

interface RestaurantPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ time?: string }>;
}

const DAYS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

const getRestaurantBySlug = cache(async (slug: string) => {
  return prisma.restaurant.findUnique({
    where: { slug },
    include: {
      commune: {
        include: { wilaya: true },
      },
      photos: {
        orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
      },
      hours: {
        orderBy: { dayOfWeek: "asc" },
      },
      closures: true,
      menuCategories: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
            orderBy: { priceDZD: "asc" },
          },
        },
      },
      diningAreas: {
        include: {
          _count: {
            select: {
              tables: {
                where: { isActive: true },
              },
            },
          },
        },
      },
      promotions: {
        where: {
          isActive: true,
          OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }],
        },
        orderBy: { discountValue: "desc" },
      },
      promoSlots: {
        where: { isActive: true },
        orderBy: [{ discountPercent: "desc" }, { startTime: "asc" }],
      },
      reviews: {
        where: { status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          user: {
            select: { name: true },
          },
          reservation: {
            select: {
              referenceNumber: true,
              date: true,
              covers: true,
            },
          },
        },
      },
    },
  });
});

export async function generateMetadata({ params }: RestaurantPageProps) {
  const { slug } = await params;
  const restaurant = await getRestaurantBySlug(slug);

  if (!restaurant) {
    return { title: "Restaurant introuvable — GoResto Algérie" };
  }

  const zone = restaurant.neighborhood || restaurant.commune.nameFr;
  const title = `${restaurant.name} (${zone}, Alger) — Réservation & Carte en DA`;
  const description = restaurant.descriptionFr.slice(0, 160);
  const coverUrl =
    restaurant.photos.find((p) => p.isCover)?.url || restaurant.photos[0]?.url;

  return {
    title,
    description,
    alternates: {
      canonical: `/restaurant/${restaurant.slug}`,
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "fr_DZ",
      ...(coverUrl ? { images: [{ url: coverUrl, alt: restaurant.name }] } : {}),
    },
  };
}

export default async function RestaurantDetailPage({
  params,
  searchParams,
}: RestaurantPageProps) {
  const { slug } = await params;
  const [resolvedSearchParams, session, restaurant] = await Promise.all([
    searchParams ? searchParams : Promise.resolve(undefined),
    auth(),
    getRestaurantBySlug(slug),
  ]);

  if (!restaurant || restaurant.status !== "ACTIVE") {
    notFound();
  }

  const isAdmin =
    session?.user?.role === "SUPER_ADMIN" || session?.user?.role === "ADMIN";
  const ownerMembership =
    !isAdmin && session?.user?.id
      ? await prisma.restaurantMember.findFirst({
          where: {
            restaurantId: restaurant.id,
            userId: session.user.id,
            role: { in: ["OWNER", "MANAGER"] },
          },
          select: { id: true },
        })
      : null;
  const canReplyAsOwner = isAdmin || Boolean(ownerMembership);

  const coverPhoto =
    restaurant.photos.find((p) => p.isCover) || restaurant.photos[0];
  const galleryPhotos = restaurant.photos.slice(0, 5);

  const PRICE_LABELS: Record<number, string> = {
    1: "~1 200 DA",
    2: "~2 500 DA",
    3: "~4 000 DA",
    4: "~6 500 DA",
  };
  const priceSymbols = PRICE_LABELS[restaurant.priceRange] ?? "~2 500 DA";

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] pb-16">
      <RestaurantJsonLd restaurant={restaurant} />
      {/* Barre de retour */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <Link
          href="/restaurants"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--muted-foreground)] hover:text-[#D94E28] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Retour aux restaurants d&apos;Alger
        </Link>
      </div>

      {/* Galerie mosaïque 5 photos */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 h-[340px] sm:h-[420px] rounded-3xl overflow-hidden">
          <div className="md:col-span-2 md:row-span-2 relative h-full">
            {coverPhoto ? (
              <Image
                src={coverPhoto.url}
                alt={coverPhoto.altText || `${restaurant.name} à ${restaurant.commune.nameFr}, Alger`}
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground text-sm">
                {restaurant.name}
              </div>
            )}
            <div className="absolute top-4 left-4 flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-xs text-white text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Établissement Vérifié GoResto
              </span>
            </div>
          </div>

          {galleryPhotos.slice(1, 5).map((photo, idx) => (
            <div key={photo.id || idx} className="hidden md:block relative h-full">
              <Image
                src={photo.url}
                alt={photo.altText || `${restaurant.name} — vue ${idx + 2}`}
                fill
                sizes="25vw"
                className="object-cover hover:scale-105 transition-transform duration-300"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Contenu principal : Colonne gauche (Infos, Menu, Horaires, Avis) + Colonne droite (Réservation) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          {/* En-tête de l'établissement */}
          <div className="space-y-3 border-b border-[var(--border)] pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-[#D94E28]/10 text-[#D94E28] font-bold">
                {restaurant.neighborhood || restaurant.commune.nameFr}
              </span>
              <span className="text-[var(--muted-foreground)]">•</span>
              <span className="font-semibold text-[var(--muted-foreground)]">
                {restaurant.commune.nameFr}, Wilaya d&apos;{restaurant.commune.wilaya.nameFr}
              </span>
              <span className="text-[var(--muted-foreground)]">•</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {priceSymbols}
              </span>
              {restaurant.hasClickAndCollect && (
                <>
                  <span className="text-[var(--muted-foreground)]">•</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      restaurant.isTakeawayPaused
                        ? "bg-zinc-500/10 text-[var(--muted-foreground)] border border-zinc-500/20"
                        : "bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30"
                    }`}
                  >
                    <ShoppingBag className="h-3 w-3" />
                    {restaurant.isTakeawayPaused
                      ? "À emporter en pause"
                      : "Click & Collect disponible"}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  {restaurant.name}
                </h1>
                {restaurant.descriptionAr && (
                  <p className="text-sm text-[var(--muted-foreground)] font-medium mt-1" dir="rtl">
                    {restaurant.descriptionAr}
                  </p>
                )}
              </div>

              <a
                href="#avis-certifies"
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs hover:border-[#D94E28] transition-colors"
              >
                <div className="p-2 rounded-xl bg-amber-400/15 text-amber-500">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                </div>
                <div>
                  <div className="text-sm font-black">
                    {restaurant.reviewsCount > 0
                      ? `${restaurant.averageRating.toFixed(1)} / 5`
                      : "Nouveau"}
                  </div>
                  <div className="text-[11px] text-[var(--muted-foreground)]">
                    {restaurant.reviewsCount} avis certifiés
                  </div>
                </div>
              </a>
            </div>

            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed pt-2">
              {restaurant.descriptionFr}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[var(--muted-foreground)]">
              <span className="flex items-center gap-1.5 font-medium">
                <MapPin className="h-4 w-4 text-[#D94E28]" />
                {restaurant.address}
              </span>
              <span className="flex items-center gap-1.5 font-mono font-semibold">
                <Phone className="h-4 w-4 text-[#D94E28]" />
                {restaurant.phone}
              </span>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <FavoriteButton restaurantId={restaurant.id} />

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Découvre ${restaurant.name} (${restaurant.commune.nameFr}) sur GoResto Algérie : ${process.env.NEXT_PUBLIC_APP_URL || "https://goresto.dz"}/restaurant/${restaurant.slug}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Partager
                </a>

                {restaurant.latitude !== null && restaurant.longitude !== null && (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${restaurant.latitude}&mlon=${restaurant.longitude}#map=17/${restaurant.latitude}/${restaurant.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:border-[#D94E28] text-[var(--foreground)] text-xs font-bold transition-colors"
                  >
                    <Navigation className="h-3.5 w-3.5 text-blue-500" />
                    Itinéraire
                  </a>
                )}

                <ReportModalButton
                  reporterType="CUSTOMER"
                  restaurantId={restaurant.id}
                  restaurantName={restaurant.name}
                  defaultCategory="RESERVATION_ISSUE"
                  buttonLabel="Signaler"
                  defaultName={session?.user?.name ?? ""}
                  defaultEmail={session?.user?.email ?? ""}
                />
              </div>
            </div>
          </div>

          {/* Offres Exclusives GoResto */}
          {restaurant.promotions.length > 0 && (
            <div className="rounded-2xl border border-[#D94E28]/30 bg-gradient-to-r from-[#D94E28]/10 via-amber-500/5 to-transparent p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-[#D94E28] flex items-center gap-2 uppercase tracking-wider">
                <Sparkles className="h-4 w-4" />
                Offres Exclusives GoResto
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {restaurant.promotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[var(--foreground)]">
                        {promo.name}
                      </p>
                      <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5">
                        Code : <span className="font-mono font-bold text-[#D94E28]">{promo.code}</span>
                        {promo.minOrderDZD > 0 && ` • Min ${promo.minOrderDZD.toLocaleString("fr-DZ")} DA`}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#D94E28] text-white text-xs font-black shrink-0">
                      {promo.discountType === "PERCENT"
                        ? `-${promo.discountValue}%`
                        : `-${promo.discountValue} DA`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Espaces & Salles disponibles */}
          {restaurant.diningAreas.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <Users className="h-5 w-5 text-[#D94E28]" />
                Espaces & Ambiances de Salle
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {restaurant.diningAreas.map((area) => (
                  <div
                    key={area.id}
                    className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-1"
                  >
                    <h3 className="text-xs font-bold text-[var(--foreground)]">
                      {area.name}
                    </h3>
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {area._count.tables} tables configurées
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Carte & Menus en Dinars Algériens (DA) */}
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Utensils className="h-5 w-5 text-[#D94E28]" />
                Carte & Spécialités (Tarifs en DA)
              </h2>
              <span className="text-xs font-semibold text-[var(--muted-foreground)]">
                Prix nets en Dinars Algériens
              </span>
            </div>

            <div className="space-y-6">
              {restaurant.menuCategories.map((category) => (
                <div
                  key={category.id}
                  className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                    <h3 className="text-base font-bold text-[#D94E28]">
                      {category.nameFr}
                    </h3>
                    {category.nameAr && (
                      <span className="text-xs text-[var(--muted-foreground)] font-semibold" dir="rtl">
                        {category.nameAr}
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-[var(--border)]">
                    {category.items.map((item) => (
                      <div
                        key={item.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <h4 className="text-sm font-bold text-[var(--foreground)]">
                            {item.nameFr}
                          </h4>
                          {item.description && (
                            <p className="text-xs text-[var(--muted-foreground)]">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 px-3 py-1 rounded-lg bg-[var(--muted)] tabular-nums text-xs font-bold text-[var(--foreground)]">
                          {item.priceDZD.toLocaleString("fr-DZ")} DA
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Horaires d'ouverture */}
          <section className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#D94E28]" />
              Horaires d&apos;ouverture (Midi & Soir)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {restaurant.hours.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-[var(--border)]"
                >
                  <span className="font-bold">{DAYS_FR[h.dayOfWeek]}</span>
                  {h.isClosed ? (
                    <span className="text-rose-500 font-bold">Fermé</span>
                  ) : (
                    <span className="font-mono text-[var(--muted-foreground)]">
                      {h.lunchOpen}–{h.lunchClose} • {h.dinnerOpen}–{h.dinnerClose}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Section Avis Certifiés GoResto + Google Maps */}
          <RestaurantReviewsSection
            restaurantName={restaurant.name}
            averageRating={restaurant.averageRating}
            reviewsCount={restaurant.reviewsCount}
            googlePlaceId={restaurant.googlePlaceId}
            googleRating={restaurant.googleRating}
            googleReviewsCount={restaurant.googleReviewsCount}
            reviews={restaurant.reviews}
            canReplyAsOwner={canReplyAsOwner}
          />
        </div>

        {/* Colonne droite : Encart de Réservation Instantanée + Click & Collect */}
        <div id="reserver" className="lg:col-span-4 scroll-mt-24">
          <div className="sticky top-24 space-y-4">
            {restaurant.hasClickAndCollect && (() => {
              const openStatus = getRestaurantOpenStatus(
                restaurant.hours,
                restaurant.closures
              );
              return (
                <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-xs">
                  {!openStatus.isOpen ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-zinc-500/10 border border-zinc-500/20 text-[var(--muted-foreground)] font-semibold text-xs text-center space-y-1">
                      <div className="flex items-center justify-center gap-2">
                        <Clock className="h-4 w-4 shrink-0 opacity-70" />
                        <span>Fermé actuellement — Commandes indisponibles</span>
                      </div>
                      {openStatus.nextOpenLabel && (
                        <p className="text-[11px] opacity-80">
                          Prochaine ouverture : {openStatus.nextOpenLabel}
                        </p>
                      )}
                    </div>
                  ) : !restaurant.isTakeawayPaused ? (
                    <Link
                      href={`/restaurant/${restaurant.slug}/emporter`}
                      className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#D94E28] to-[#F59E0B] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-md transition-all"
                    >
                      <ShoppingBag className="h-4 w-4 shrink-0" />
                      <span>Commander à emporter</span>
                      <span className="text-[11px] font-bold bg-black/20 px-2 py-0.5 rounded-full">
                        ~{restaurant.defaultPrepTimeMinutes} min
                      </span>
                    </Link>
                  ) : (
                    <div className="w-full py-3 px-4 rounded-2xl bg-zinc-500/10 border border-zinc-500/20 text-[var(--muted-foreground)] font-semibold text-xs flex items-center justify-center gap-2 text-center">
                      <ShoppingBag className="h-4 w-4 shrink-0 opacity-60" />
                      <span>À emporter indisponible pour le moment</span>
                    </div>
                  )}
                </div>
              );
            })()}

            <ReservationCard
              restaurantId={restaurant.id}
              restaurantName={restaurant.name}
              minNoticeMinutes={restaurant.minNoticeMinutes}
              initialTime={resolvedSearchParams?.time}
              promoSlots={restaurant.promoSlots.map((p) => ({
                id: p.id,
                dayOfWeek: p.dayOfWeek,
                startTime: p.startTime,
                endTime: p.endTime,
                discountPercent: p.discountPercent,
                maxCovers: p.maxCovers,
                currentCovers: p.currentCovers,
                label: p.label,
              }))}
            />
            <p className="text-[11px] text-center text-[var(--muted-foreground)] px-2">
              Seuls les clients ayant honoré leur réservation peuvent déposer un avis certifié GoResto.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
