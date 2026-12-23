import Link from "next/link";
import { Star, Utensils, ShoppingBag } from "lucide-react";
import { FavoriteButton } from "@/components/shared/FavoriteButton";

export interface HomeRestaurantCardDTO {
  id: string;
  name: string;
  slug: string;
  descriptionFr: string;
  cuisineLabel?: string;
  neighborhood: string | null;
  communeName: string;
  wilayaName: string;
  priceRange: number;
  averageRating: number;
  googleRating: number | null;
  reviewsCount: number;
  coverUrl: string | null;
  promoLabel: string | null;
  quickSlots: string[];
  hasClickAndCollect?: boolean;
  isTakeawayPaused?: boolean;
}

const PRICE_RANGE_ESTIMATE: Record<number, string> = {
  1: "~1 200 DA",
  2: "~2 500 DA",
  3: "~4 000 DA",
  4: "~6 500 DA",
};

export function RestaurantCard({ resto }: { resto: HomeRestaurantCardDTO }) {
  const displayRating =
    resto.averageRating > 0 ? resto.averageRating : (resto.googleRating ?? 0);
  const priceLabel = PRICE_RANGE_ESTIMATE[resto.priceRange] ?? "~2 500 DA";
  const locationLabel = resto.neighborhood || resto.communeName;
  const cuisine = resto.cuisineLabel || "Cuisine d'Alger";

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#1A1715] transition-all duration-300 hover:border-amber-500/30 hover:shadow-xl hover:shadow-black/30">
      {/* Photo 16:10 */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-t-2xl bg-[#12100E]">
        <Link href={`/restaurant/${resto.slug}`} className="block h-full w-full">
          {resto.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resto.coverUrl}
              alt={resto.name}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1A1715] to-[#12100E] text-amber-500/30">
              <Utensils className="h-9 w-9" />
            </div>
          )}
        </Link>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#1A1715]/80 to-transparent" />

        {/* Badge promo safran (haut gauche) + Favori (haut droite) */}
        <div className="absolute top-3 inset-x-3 flex items-start justify-between gap-2">
          <div>
            {resto.promoLabel && (
              <span className="inline-flex items-center rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-2.5 py-1 text-[11px] font-extrabold text-[#0F0E0D] shadow-md">
                {resto.promoLabel}
              </span>
            )}
          </div>
          <FavoriteButton restaurantId={resto.id} />
        </div>
      </div>

      {/* Maximum 3 lignes propres sous la photo */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-3">
        {/* Ligne 1 : Nom + Note vérifiée */}
        <div className="flex items-center justify-between gap-3">
          <Link href={`/restaurant/${resto.slug}`} className="min-w-0">
            <h3 className="truncate text-base font-bold tracking-tight text-[#F6F2EB] transition-colors group-hover:text-[#F59E0B]">
              {resto.name}
            </h3>
          </Link>

          {displayRating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold tabular-nums text-[#F6F2EB]">
              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              {displayRating.toFixed(1)}
            </span>
          )}
        </div>

        {/* Ligne 2 : Quartier · Type de cuisine · Gamme de prix */}
        <p className="truncate text-xs font-medium text-[#A8A095]">
          {locationLabel} · {cuisine} · {priceLabel}
        </p>

        {resto.hasClickAndCollect && (
          <div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                resto.isTakeawayPaused
                  ? "bg-white/5 text-[#A8A095] border border-white/10"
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

        {/* Ligne 3 : 3 boutons de créneaux cliquables */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {resto.quickSlots.slice(0, 3).map((slot) => (
            <Link
              key={slot}
              href={`/restaurant/${resto.slug}?time=${encodeURIComponent(slot)}#reserver`}
              className="rounded-xl border border-white/10 bg-[#12100E] py-2 text-center text-xs font-bold tabular-nums text-[#F6F2EB] transition-all duration-200 hover:border-transparent hover:bg-gradient-to-r hover:from-[#F59E0B] hover:to-[#EA580C] hover:text-[#0F0E0D]"
            >
              {slot}
            </Link>
          ))}
        </div>
      </div>
    </article>
  );
}
