import {
  Star,
  ShieldCheck,
  MapPin,
  MessageSquareQuote,
  Utensils,
  ConciergeBell,
  LampCeiling,
  Coins,
  CheckCircle2,
} from "lucide-react";
import { RestaurantOwnerReplyForm } from "./RestaurantOwnerReplyForm";

export interface ReviewItemDTO {
  id: string;
  rating: number;
  foodRating: number;
  serviceRating: number;
  ambianceRating: number;
  priceQualityRating: number;
  comment: string;
  photos: string[];
  tags: string[];
  restaurantReply: string | null;
  repliedAt: Date | string | null;
  createdAt: Date | string;
  user: {
    name: string | null;
  };
  reservation: {
    referenceNumber: string;
    date: Date | string;
    covers: number;
  };
}

interface RestaurantReviewsSectionProps {
  restaurantName: string;
  averageRating: number;
  reviewsCount: number;
  googlePlaceId?: string | null;
  googleRating?: number | null;
  googleReviewsCount?: number | null;
  reviews: ReviewItemDTO[];
  canReplyAsOwner: boolean;
}

export function RestaurantReviewsSection({
  restaurantName,
  averageRating,
  reviewsCount,
  googlePlaceId,
  googleRating,
  googleReviewsCount,
  reviews,
  canReplyAsOwner,
}: RestaurantReviewsSectionProps) {
  const starCounts = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r) => Math.round(r.rating) === star).length;
    const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
    return { star, count, pct };
  });

  const avgFood =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.foodRating, 0) / reviews.length
        ).toFixed(1)
      : "5.0";
  const avgService =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.serviceRating, 0) / reviews.length
        ).toFixed(1)
      : "5.0";
  const avgAmbiance =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.ambianceRating, 0) / reviews.length
        ).toFixed(1)
      : "5.0";
  const avgPriceQuality =
    reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + r.priceQualityRating, 0) /
          reviews.length
        ).toFixed(1)
      : "5.0";

  return (
    <section id="avis-certifies" className="space-y-6 pt-8 border-t border-[var(--border)]">
      {/* En-tête & Macarons de certification hybride */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[var(--foreground)] flex items-center gap-2">
            Avis Clients & Réputation Certifiée
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            100% des avis GoResto proviennent de réservations réellement honorées chez {restaurantName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Macaron Officiel GoResto */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <div className="text-left">
              <span className="block text-[10px] uppercase font-extrabold tracking-wider">
                Note Certifiée GoResto
              </span>
              <span className="text-xs font-black">
                {reviewsCount > 0 ? `${averageRating.toFixed(1)} / 5` : "Nouveau"}{" "}
                <span className="font-normal opacity-80">
                  ({reviewsCount} {reviewsCount > 1 ? "repas vérifiés" : "repas vérifié"})
                </span>
              </span>
            </div>
          </div>

          {/* Macaron Secondaire Google Maps */}
          {googlePlaceId && googleRating && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-700 dark:text-blue-300">
              <MapPin className="h-4 w-4 text-blue-600 shrink-0" />
              <div className="text-left">
                <span className="block text-[10px] uppercase font-extrabold tracking-wider">
                  Note Google Maps
                </span>
                <span className="text-xs font-black">
                  {googleRating.toFixed(1)} / 5{" "}
                  {googleReviewsCount ? (
                    <span className="font-normal opacity-80">
                      ({googleReviewsCount} avis Google)
                    </span>
                  ) : null}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tableau de synthèse : Jauge globale + Histogramme + 4 sous-critères */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-xs">
        {/* Score Global */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center text-center border-b lg:border-b-0 lg:border-r border-[var(--border)] pb-6 lg:pb-0 lg:pr-6">
          <div className="text-5xl font-black text-[var(--foreground)] tracking-tight">
            {reviewsCount > 0 ? averageRating.toFixed(1) : "—"}
            <span className="text-xl text-[var(--muted-foreground)] font-semibold">
              /5
            </span>
          </div>
          <div className="flex items-center gap-1 my-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-5 w-5 ${
                  star <= Math.round(averageRating || 5)
                    ? "fill-amber-400 text-amber-400"
                    : "text-zinc-300 dark:text-zinc-700"
                }`}
              />
            ))}
          </div>
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Basé sur {reviewsCount} additions honorées
          </p>
        </div>

        {/* Histogramme de distribution */}
        <div className="lg:col-span-4 flex flex-col justify-center space-y-2 border-b lg:border-b-0 lg:border-r border-[var(--border)] pb-6 lg:pb-0 lg:pr-6">
          {starCounts.map((item) => (
            <div key={item.star} className="flex items-center gap-2.5 text-xs">
              <span className="w-12 font-bold text-[var(--foreground)] flex items-center gap-1">
                {item.star} <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all"
                  style={{ width: `${item.pct}%` }}
                />
              </div>
              <span className="w-9 text-right font-mono text-[11px] text-[var(--muted-foreground)]">
                {item.pct}%
              </span>
            </div>
          ))}
        </div>

        {/* Détail des 4 critères */}
        <div className="lg:col-span-4 grid grid-cols-2 gap-3 content-center">
          <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] font-semibold">
              <Utensils className="h-3.5 w-3.5 text-[#D94E28]" />
              Cuisine
            </div>
            <p className="text-lg font-black text-[var(--foreground)] mt-1">
              {avgFood} <span className="text-xs font-normal">/ 5</span>
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] font-semibold">
              <ConciergeBell className="h-3.5 w-3.5 text-[#D94E28]" />
              Service
            </div>
            <p className="text-lg font-black text-[var(--foreground)] mt-1">
              {avgService} <span className="text-xs font-normal">/ 5</span>
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] font-semibold">
              <LampCeiling className="h-3.5 w-3.5 text-[#D94E28]" />
              Ambiance
            </div>
            <p className="text-lg font-black text-[var(--foreground)] mt-1">
              {avgAmbiance} <span className="text-xs font-normal">/ 5</span>
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-[var(--border)]">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-foreground)] font-semibold">
              <Coins className="h-3.5 w-3.5 text-[#D94E28]" />
              Qualité/Prix
            </div>
            <p className="text-lg font-black text-[var(--foreground)] mt-1">
              {avgPriceQuality} <span className="text-xs font-normal">/ 5</span>
            </p>
          </div>
        </div>
      </div>

      {/* Liste des avis vérifiés */}
      {reviews.length === 0 ? (
        <div className="p-8 rounded-3xl border border-dashed border-[var(--border)] text-center space-y-2">
          <p className="text-sm font-bold text-[var(--foreground)]">
            Aucun avis GoResto publié pour le moment
          </p>
          <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
            Réservez votre table chez {restaurantName} et honorez votre repas pour être le premier client vérifié à partager votre expérience.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const mealDate = new Date(review.reservation.date).toLocaleDateString(
              "fr-DZ",
              { day: "numeric", month: "long", year: "numeric" }
            );

            return (
              <article
                key={review.id}
                className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-[#D94E28]/10 text-[#D94E28] font-black text-sm flex items-center justify-center">
                      {(review.user.name || "C")[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--foreground)]">
                          {review.user.name || "Client GoResto"}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <ShieldCheck className="h-3 w-3" />
                          Réservation honorée • {review.reservation.covers} pers.
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted-foreground)]">
                        Repas du {mealDate} • Réf {review.reservation.referenceNumber}
                      </p>
                    </div>
                  </div>

                  {/* Note globale de l'avis */}
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-black text-[var(--foreground)]">
                      {review.rating}.0
                    </span>
                    <span className="text-[11px] text-[var(--muted-foreground)]">
                      / 5
                    </span>
                  </div>
                </div>

                {/* Sous-notes détaillées */}
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 font-semibold">
                    Cuisine : <strong>{review.foodRating}/5</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 font-semibold">
                    Service : <strong>{review.serviceRating}/5</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 font-semibold">
                    Ambiance : <strong>{review.ambianceRating}/5</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 font-semibold">
                    Qualité/Prix : <strong>{review.priceQualityRating}/5</strong>
                  </span>
                </div>

                {/* Tags d'ambiance */}
                {review.tags && review.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {review.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#D94E28]/10 text-[#D94E28]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Commentaire */}
                <p className="text-xs sm:text-sm text-[var(--foreground)] leading-relaxed">
                  {review.comment}
                </p>

                {/* Photos des plats prises par le client */}
                {review.photos && review.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {review.photos.map((photoUrl, idx) => (
                      <a
                        key={idx}
                        href={photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block h-20 w-28 rounded-2xl overflow-hidden border border-[var(--border)] hover:opacity-90 transition-opacity"
                      >
                        <img
                          src={photoUrl}
                          alt={`Photo repas ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {/* Réponse officielle du restaurateur */}
                {review.restaurantReply && (
                  <div className="mt-3 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border-l-4 border-[#D94E28] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#D94E28] flex items-center gap-1.5">
                        <MessageSquareQuote className="h-4 w-4" />
                        Réponse officielle de {restaurantName}
                      </span>
                      {review.repliedAt && (
                        <span className="text-[10px] text-[var(--muted-foreground)]">
                          {new Date(review.repliedAt).toLocaleDateString("fr-DZ")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--foreground)] leading-relaxed">
                      {review.restaurantReply}
                    </p>
                  </div>
                )}

                {/* Formulaire de réponse si l'utilisateur connecté est OWNER/MANAGER */}
                {canReplyAsOwner && (
                  <RestaurantOwnerReplyForm
                    reviewId={review.id}
                    existingReply={review.restaurantReply}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
