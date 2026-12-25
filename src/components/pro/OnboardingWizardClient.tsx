"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeOnboardingAction } from "@/modules/pro/onboarding-actions";
import {
  Clock,
  UtensilsCrossed,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Loader2,
  Building2,
  AlertCircle,
  Camera,
  UploadCloud,
  Trash2,
  Star,
} from "lucide-react";

interface OnboardingWizardClientProps {
  restaurant: {
    id: string;
    name: string;
    address: string;
    phone: string;
    descriptionFr: string;
    defaultCapacity: number;
    avgMealMinutes: number;
  };
}

export function OnboardingWizardClient({ restaurant }: OnboardingWizardClientProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Étape 1 : Infos & Capacité
  const [descriptionFr, setDescriptionFr] = useState(
    restaurant.descriptionFr || "Cuisine gastronomique authentique dans un cadre chaleureux."
  );
  const [phone, setPhone] = useState(restaurant.phone || "");
  const [defaultCapacity, setDefaultCapacity] = useState(restaurant.defaultCapacity || 40);
  const [avgMealMinutes, setAvgMealMinutes] = useState(restaurant.avgMealMinutes || 90);

  // Étape 2 : Galerie Photo (5 minimum)
  const [photos, setPhotos] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Étape 3 : Horaires
  const [lunchOpen, setLunchOpen] = useState("12:00");
  const [lunchClose, setLunchClose] = useState("15:00");
  const [dinnerOpen, setDinnerOpen] = useState("19:00");
  const [dinnerClose, setDinnerClose] = useState("23:00");
  const [closedDay, setClosedDay] = useState(1);

  // Étape 4 : Carte & Premier Plat
  const [categoryName, setCategoryName] = useState("Plats Principaux");
  const [dishName, setDishName] = useState("");
  const [dishPrice, setDishPrice] = useState(1500);

  // Téléversement d'image direct
  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setError(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (data.success && data.url) {
          setPhotos((prev) => [...prev, data.url]);
        } else {
          setError(data.error || "Erreur lors du téléversement d'une image.");
          break;
        }
      }
    } catch {
      setError("Échec de connexion lors du téléversement.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const removePhoto = (indexToRemove: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (photos.length < 5) {
      setError("Vous devez ajouter au moins 5 photos de votre établissement avant de valider.");
      setStep(2);
      return;
    }

    const formData = new FormData();
    formData.append("descriptionFr", descriptionFr);
    formData.append("phone", phone);
    formData.append("defaultCapacity", defaultCapacity.toString());
    formData.append("avgMealMinutes", avgMealMinutes.toString());
    formData.append("photoUrls", JSON.stringify(photos));
    formData.append("lunchOpen", lunchOpen);
    formData.append("lunchClose", lunchClose);
    formData.append("dinnerOpen", dinnerOpen);
    formData.append("dinnerClose", dinnerClose);
    formData.append("closedDay", closedDay.toString());
    formData.append("categoryName", categoryName);
    formData.append("dishName", dishName);
    formData.append("dishPrice", dishPrice.toString());

    startTransition(async () => {
      const res = await completeOnboardingAction(restaurant.id, formData);
      if (res.success) {
        router.push("/pro");
        router.refresh();
      } else {
        setError(res.error || "Erreur lors de la mise en ligne.");
      }
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Barre d'étapes */}
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
        {[
          { num: 1, label: "Établissement" },
          { num: 2, label: "Photos (Min. 5)" },
          { num: 3, label: "Horaires" },
          { num: 4, label: "Premier Plat" },
          { num: 5, label: "Mise en Ligne" },
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2">
            <div
              className={`h-7 w-7 rounded-full flex items-center justify-center font-bold text-xs ${
                step === s.num
                  ? "bg-[#D94E28] text-foreground shadow-xs"
                  : step > s.num
                  ? "bg-emerald-500 text-white"
                  : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border border-[var(--border)]"
              }`}
            >
              {step > s.num ? "✓" : s.num}
            </div>
            <span
              className={`text-xs font-semibold hidden sm:inline ${
                step === s.num ? "text-[var(--foreground)]" : "text-[var(--muted-foreground)]"
              }`}
            >
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
        {/* ÉTAPE 1 : IDENTITÉ & CAPACITÉ */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#D94E28]" />
                Présentation & Règles de Capacité
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                Définissez la description visible par vos clients et votre capacité d&apos;accueil.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Description publique de votre restaurant</label>
                <textarea
                  required
                  rows={3}
                  value={descriptionFr}
                  onChange={(e) => setDescriptionFr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Téléphone direct de réservation</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550112233"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Capacité totale de salle (couverts max)</label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    required
                    value={defaultCapacity}
                    onChange={(e) => setDefaultCapacity(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono focus:outline-none focus:border-[#D94E28]"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Durée moyenne d&apos;un repas (minutes)</label>
                  <select
                    value={avgMealMinutes}
                    onChange={(e) => setAvgMealMinutes(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] focus:outline-none focus:border-[#D94E28]"
                  >
                    <option value={60}>60 minutes (Service rapide)</option>
                    <option value={90}>90 minutes (Standard)</option>
                    <option value={120}>120 minutes (Gastronomique)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : PHOTOS DU RESTAURANT (OBLIGATION 5 PHOTOS MINIMUM) */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Camera className="h-5 w-5 text-[#D94E28]" />
                  Photos de l&apos;Établissement (5 minimum requises)
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  Montrez votre salle, terrasse et plats signatures. La première photo servira de couverture.
                </p>
              </div>

              <div
                className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                  photos.length >= 5
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : "bg-rose-500/10 text-rose-600 border border-rose-500/30"
                }`}
              >
                <span>{photos.length} / 5 photos requises</span>
                {photos.length >= 5 && <CheckCircle2 className="h-3.5 w-3.5" />}
              </div>
            </div>

            {/* Zone de téléversement */}
            <div className="p-6 border-2 border-dashed border-[var(--border)] rounded-2xl bg-[var(--input-bg)] text-center space-y-3">
              <UploadCloud className="h-10 w-10 text-[#D94E28] mx-auto opacity-80" />
              <div>
                <span className="text-xs font-bold block">Ajouter des photos réelles de votre restaurant</span>
                <span className="text-[11px] text-[var(--muted-foreground)]">Format JPG, PNG ou WEBP (jusqu&apos;à 10 Mo)</span>
              </div>

              <div>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-foreground text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-xs">
                  {isUploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                  <span>{isUploading ? "Import en cours..." : "Sélectionner des photos"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={isUploading}
                    onChange={handleUploadPhoto}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Grille des photos téléversées */}
            {photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                {photos.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--border)] group bg-card"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Photo ${idx + 1}`} className="h-full w-full object-cover" />

                    {idx === 0 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[9px] flex items-center gap-1 shadow-sm">
                        <Star className="h-2.5 w-2.5 fill-current" /> Couverture
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-rose-600 text-white transition-colors"
                      title="Supprimer cette photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ÉTAPE 3 : HORAIRES DE SERVICE */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#D94E28]" />
                Horaires des Services
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                Indiquez les créneaux pendant lesquels vos clients peuvent réserver.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-3">
                <span className="font-bold text-[#D94E28] block">Service du Midi</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] mb-1">Ouverture</label>
                    <input
                      type="time"
                      value={lunchOpen}
                      onChange={(e) => setLunchOpen(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Fermeture</label>
                    <input
                      type="time"
                      value={lunchClose}
                      onChange={(e) => setLunchClose(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-3">
                <span className="font-bold text-[#D94E28] block">Service du Soir</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] mb-1">Ouverture</label>
                    <input
                      type="time"
                      value={dinnerOpen}
                      onChange={(e) => setDinnerOpen(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Fermeture</label>
                    <input
                      type="time"
                      value={dinnerClose}
                      onChange={(e) => setDinnerClose(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Jour de fermeture hebdomadaire</label>
                <select
                  value={closedDay}
                  onChange={(e) => setClosedDay(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
                >
                  <option value={-1}>Ouvert 7j/7 (aucun jour de fermeture)</option>
                  <option value={0}>Dimanche</option>
                  <option value={1}>Lundi</option>
                  <option value={2}>Mardi</option>
                  <option value={3}>Mercredi</option>
                  <option value={4}>Jeudi</option>
                  <option value={5}>Vendredi</option>
                  <option value={6}>Samedi</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 4 : CARTE ET PREMIER PLAT */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <UtensilsCrossed className="h-5 w-5 text-[#D94E28]" />
                Carte & Menus
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                Ajoutez une première catégorie et votre premier plat signature pour inaugurer votre carte en Dinars Algériens (DA).
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nom de la première catégorie</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Plats Principaux, Grillades, Pizzas..."
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Nom du plat</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Couscous Royal, Entrecôte grillée..."
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Prix en Dinars Algériens (DA)</label>
                <input
                  type="number"
                  min="50"
                  step="50"
                  required
                  value={dishPrice}
                  onChange={(e) => setDishPrice(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono focus:outline-none focus:border-[#D94E28]"
                />
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 5 : RÉCAPITULATIF ET VALIDATION FINALE */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                Prêt pour la Mise en Ligne !
              </h2>
              <p className="text-xs text-[var(--muted-foreground)]">
                Toutes les informations obligatoires ont été saisies. En confirmant, votre établissement sera visible dans l&apos;annuaire GoResto.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] text-xs space-y-2">
              <div className="flex justify-between py-1 border-b border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Établissement :</span>
                <span className="font-bold">{restaurant.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Photos enregistrées :</span>
                <span className="font-bold text-emerald-600">{photos.length} photos</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Capacité de salle :</span>
                <span className="font-mono font-bold">{defaultCapacity} personnes</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Blocage table :</span>
                <span className="font-mono font-bold">{avgMealMinutes} minutes</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Horaires :</span>
                <span className="font-mono font-bold">{lunchOpen}-{lunchClose} & {dinnerOpen}-{dinnerClose}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--muted-foreground)]">Plat configuré :</span>
                <span className="font-bold text-[#D94E28]">{dishName} ({dishPrice} DA)</span>
              </div>
            </div>
          </div>
        )}

        {/* Boutons de navigation */}
        <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(step - 1);
              }}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] hover:bg-[var(--input-bg)] flex items-center gap-1.5 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              Précédent
            </button>
          ) : <div />}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                if (step === 2 && photos.length < 5) {
                  setError(`Vous devez téléverser au minimum 5 photos (actuellement : ${photos.length}/5).`);
                  return;
                }
                if (step === 4 && !dishName.trim()) {
                  setError("Veuillez saisir un premier nom de plat.");
                  return;
                }
                setStep(step + 1);
              }}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-foreground flex items-center gap-1.5 transition-colors shadow-xs"
            >
              Suivant
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isPending || photos.length < 5}
              className="px-6 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 transition-colors shadow-xs disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Activation en cours...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Activer & Ouvrir mon restaurant</span>
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
