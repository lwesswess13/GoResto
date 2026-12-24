"use client";

import { useState, useTransition } from "react";
import { submitPostMealReview } from "@/modules/reviews/actions";
import {
  Star,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Utensils,
  ConciergeBell,
  LampCeiling,
  Coins,
  Camera,
  Plus,
  Trash2,
  ShieldCheck,
} from "lucide-react";

interface PostMealReviewModalProps {
  reservationId: string;
  referenceNumber: string;
  restaurantName: string;
  reservationDateFormatted: string;
  covers: number;
  billAmountDZD?: number | null;
}

const AVAILABLE_TAGS = [
  "En famille",
  "Romantique",
  "Repas d'affaires",
  "Entre amis",
  "Terrasse agréable",
  "Service rapide",
  "Portions généreuses",
  "Cadre calme",
  "Spécialités algériennes",
  "Vue mer / panoramique",
];

export function PostMealReviewModal({
  reservationId,
  referenceNumber,
  restaurantName,
  reservationDateFormatted,
  covers,
  billAmountDZD,
}: PostMealReviewModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [ambianceRating, setAmbianceRating] = useState(5);
  const [priceQualityRating, setPriceQualityRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(["En famille"]);
  const [comment, setComment] = useState("");
  const [photoInput, setPhotoInput] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const computedAverage = Math.round(
    (foodRating + serviceRating + ambianceRating + priceQualityRating) / 4
  );

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((t) => t !== tag)
        : prev.length < 5
        ? [...prev, tag]
        : prev
    );
  };

  const handleAddPhoto = () => {
    const trimmed = photoInput.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      setError("Veuillez saisir une URL d'image valide (https://...).");
      return;
    }
    if (photos.length >= 4) {
      setError("Vous pouvez ajouter jusqu'à 4 photos maximum.");
      return;
    }
    setPhotos((prev) => [...prev, trimmed]);
    setPhotoInput("");
    setError(null);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await submitPostMealReview(reservationId, {
        rating: computedAverage,
        foodRating,
        serviceRating,
        ambianceRating,
        priceQualityRating,
        comment,
        tags: selectedTags,
        photos,
      });

      if (!res.success) {
        setError(res.error || "Une erreur est survenue.");
      } else {
        setSuccessMsg(
          res.message || "Votre avis certifié a bien été publié !"
        );
        setTimeout(() => {
          setIsOpen(false);
        }, 1600);
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Donner mon avis certifié
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 my-8 animate-in fade-in zoom-in-95 duration-200">
            {/* En-tête */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold mb-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Repas vérifié • Réf {referenceNumber}
                </div>
                <h3 className="text-lg font-extrabold text-[var(--foreground)]">
                  Évaluer {restaurantName}
                </h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Table de {covers} {covers > 1 ? "personnes" : "personne"} du{" "}
                  {reservationDateFormatted}
                  {billAmountDZD
                    ? ` • Addition : ${billAmountDZD.toLocaleString("fr-DZ")} DA`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[var(--muted-foreground)] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {successMsg ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
                <h4 className="text-base font-bold text-[var(--foreground)]">
                  Avis certifié publié !
                </h4>
                <p className="text-xs text-[var(--muted-foreground)] max-w-sm mx-auto">
                  {successMsg}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Jauge de note globale calculée en temps réel */}
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-[var(--border)] flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] block">
                      Note globale calculée
                    </span>
                    <span className="text-xs text-[var(--muted-foreground)]">
                      Moyenne automatique de vos 4 critères
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-5 w-5 ${
                            star <= computedAverage
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-300 dark:text-zinc-700"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xl font-black text-[var(--foreground)]">
                      {computedAverage}/5
                    </span>
                  </div>
                </div>

                {/* Grille des 4 critères */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      label: "Qualité de la cuisine",
                      icon: Utensils,
                      value: foodRating,
                      setter: setFoodRating,
                    },
                    {
                      label: "Accueil & Service",
                      icon: ConciergeBell,
                      value: serviceRating,
                      setter: setServiceRating,
                    },
                    {
                      label: "Cadre & Ambiance",
                      icon: LampCeiling,
                      value: ambianceRating,
                      setter: setAmbianceRating,
                    },
                    {
                      label: "Rapport Qualité / Prix (DA)",
                      icon: Coins,
                      value: priceQualityRating,
                      setter: setPriceQualityRating,
                    },
                  ].map((crit) => {
                    const Icon = crit.icon;
                    return (
                      <div
                        key={crit.label}
                        className="p-3.5 rounded-2xl border border-[var(--border)] bg-[var(--input-bg)] space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[var(--foreground)]">
                          <span className="flex items-center gap-1.5">
                            <Icon className="h-3.5 w-3.5 text-[#D94E28]" />
                            {crit.label}
                          </span>
                          <span className="font-mono text-amber-500">
                            {crit.value}/5
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => crit.setter(star)}
                              className="p-1 rounded-lg hover:scale-110 transition-transform cursor-pointer"
                            >
                              <Star
                                className={`h-5 w-5 ${
                                  star <= crit.value
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-zinc-300 dark:text-zinc-700"
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Sélection de tags d'expérience */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[var(--foreground)]">
                    Tags de votre expérience (max 5)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_TAGS.map((tag) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? "bg-[#D94E28] text-white border-[#D94E28]"
                              : "bg-zinc-100 dark:bg-zinc-800/80 text-[var(--muted-foreground)] border-transparent hover:border-zinc-300"
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Commentaire écrit */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--foreground)]">
                    Votre avis détaillé *
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={10}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Quels plats avez-vous dégustés ? Comment s'est déroulé le service ?"
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[#D94E28]"
                  />
                </div>

                {/* Photos optionnelles */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[var(--foreground)] flex items-center gap-1.5">
                    <Camera className="h-3.5 w-3.5 text-[#D94E28]" />
                    Photos de vos plats (URLs optionnelles)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={photoInput}
                      onChange={(e) => setPhotoInput(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="flex-1 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddPhoto}
                      className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ajouter
                    </button>
                  </div>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-4 gap-2 pt-2">
                      {photos.map((url, idx) => (
                        <div
                          key={idx}
                          className="relative group h-16 rounded-xl overflow-hidden border border-[var(--border)]"
                        >
                          <img
                            src={url}
                            alt={`Photo plat ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                          >
                            <Trash2 className="h-4 w-4 text-rose-400" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Boutons d'action */}
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    disabled={isPending}
                    className="px-4 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-6 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Publier mon avis certifié
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
