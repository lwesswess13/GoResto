"use client";

import { useState, useTransition } from "react";
import { updateRestaurantSettings } from "@/modules/pro/settings-actions";
import {
  Save,
  Loader2,
  Lock,
  CheckCircle2,
  AlertCircle,
  Building2,
  Phone,
  Mail,
  MapPin,
  Clock,
  Users,
  DollarSign,
  ShoppingBag,
} from "lucide-react";

interface RestaurantSettingsFormProps {
  restaurantId: string;
  isOwner: boolean;
  initialData: {
    name: string;
    phone: string;
    email: string;
    address: string;
    defaultCapacity: number;
    minNoticeMinutes: number;
    avgMealMinutes: number;
    isAutoConfirm: boolean;
    requirePaymentType: boolean;
    kdsWarnMinutes: number;
    kdsUrgentMinutes: number;
    hasClickAndCollect: boolean;
    defaultPrepTimeMinutes: number;
    requirePickupConfirmation: boolean;
  };
}

export function RestaurantSettingsForm({
  restaurantId,
  isOwner,
  initialData,
}: RestaurantSettingsFormProps) {
  const [formData, setFormData] = useState(initialData);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    setFeedback(null);
    startTransition(async () => {
      const res = await updateRestaurantSettings(restaurantId, formData);
      if (res.success) {
        setFeedback({ type: "success", text: res.message || "Enregistré avec succès" });
      } else {
        setFeedback({ type: "error", text: res.error || "Erreur de sauvegarde" });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {!isOwner && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-3 text-amber-600 dark:text-amber-400 text-xs">
          <Lock className="h-5 w-5 shrink-0" />
          <span>
            <strong>Mode consultation uniquement :</strong> Seul le propriétaire de l&apos;établissement peut modifier ces paramètres.
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2.5 font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Bloc 1 : Coordonnées de l'établissement */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#D94E28]" />
          Identité & Coordonnées Publiques
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Nom du restaurant</label>
            <input
              type="text"
              required
              disabled={!isOwner}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Téléphone de contact / réservations</label>
            <div className="relative">
              <input
                type="tel"
                required
                disabled={!isOwner}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono disabled:opacity-60"
              />
              <Phone className="h-4 w-4 text-[var(--muted-foreground)] absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">E-mail de notification</label>
            <div className="relative">
              <input
                type="email"
                disabled={!isOwner}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono disabled:opacity-60"
              />
              <Mail className="h-4 w-4 text-[var(--muted-foreground)] absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Adresse physique complète</label>
            <div className="relative">
              <input
                type="text"
                required
                disabled={!isOwner}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60"
              />
              <MapPin className="h-4 w-4 text-[#D94E28] absolute left-3 top-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Bloc 2 : Paramètres de service et règles de réservation */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#D94E28]" />
          Règles de Réservation & Capacité
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Capacité maximale globale</label>
            <div className="relative">
              <input
                type="number"
                min="1"
                disabled={!isOwner}
                value={formData.defaultCapacity}
                onChange={(e) => setFormData({ ...formData, defaultCapacity: Number(e.target.value) })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
              />
              <Users className="h-4 w-4 text-[var(--muted-foreground)] absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Délai min. de prévenance (min)</label>
            <input
              type="number"
              min="0"
              step="5"
              disabled={!isOwner}
              value={formData.minNoticeMinutes}
              onChange={(e) => setFormData({ ...formData, minNoticeMinutes: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Durée moyenne d&apos;un repas (min)</label>
            <input
              type="number"
              min="30"
              step="15"
              disabled={!isOwner}
              value={formData.avgMealMinutes}
              onChange={(e) => setFormData({ ...formData, avgMealMinutes: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Bloc 3 : Encaissement & Automatisation */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-emerald-500" />
          Règles Opérationnelles & Caisse
        </h2>

        <div className="space-y-3 text-xs">
          <label className="flex items-start gap-3 p-3.5 border border-[var(--border)] rounded-xl cursor-pointer bg-[var(--input-bg)]">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={formData.requirePaymentType}
              onChange={(e) =>
                setFormData({ ...formData, requirePaymentType: e.target.checked })
              }
              className="mt-0.5 rounded text-[#D94E28] focus:ring-[#D94E28]"
            />
            <div>
              <span className="font-bold block">
                Demander le type de paiement
              </span>
              <span className="text-[var(--muted-foreground)]">
                Si coché, une fenêtre demande le moyen de paiement (Espèces, CIB / Edahabia, QR) à chaque encaissement et affiche la comparaison dans la Clôture Z. Si décoché, la clôture est simplifiée en 1 clic sans comparaison.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 border border-[var(--border)] rounded-xl cursor-pointer bg-[var(--input-bg)]">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={formData.isAutoConfirm}
              onChange={(e) => setFormData({ ...formData, isAutoConfirm: e.target.checked })}
              className="mt-0.5 rounded text-[#D94E28] focus:ring-[#D94E28]"
            />
            <div>
              <span className="font-bold block">
                Confirmation automatique des réservations
              </span>
              <span className="text-[var(--muted-foreground)]">
                Si la capacité le permet, les demandes des clients sont immédiatement validées sans intervention manuelle de l&apos;équipe.
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* Bloc 4 : Click & Collect (À emporter) */}
      <div
        id="click-and-collect"
        className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4 scroll-mt-24"
      >
        <h2 className="text-sm font-bold flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-[#F59E0B]" />
          Click &amp; Collect (À emporter)
        </h2>

        <div className="space-y-4 text-xs">
          <label className="flex items-start gap-3 p-3.5 border border-[var(--border)] rounded-xl cursor-pointer bg-[var(--input-bg)]">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={formData.hasClickAndCollect}
              onChange={(e) =>
                setFormData({ ...formData, hasClickAndCollect: e.target.checked })
              }
              className="mt-0.5 rounded text-[#D94E28] focus:ring-[#D94E28]"
            />
            <div>
              <span className="font-bold block">
                Activer le Click &amp; Collect sur la page publique du restaurant
              </span>
              <span className="text-[var(--muted-foreground)]">
                Permet aux clients de commander en ligne et de récupérer leur commande au comptoir sans réserver de table. Désactivé par défaut.
              </span>
            </div>
          </label>

          {formData.hasClickAndCollect && (
            <div className="space-y-4">
              <div className="max-w-xs">
                <label className="block font-semibold mb-1">
                  Temps de préparation par défaut (min)
                </label>
                <input
                  type="number"
                  min="5"
                  max="180"
                  step="5"
                  disabled={!isOwner}
                  value={formData.defaultPrepTimeMinutes}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      defaultPrepTimeMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
                />
                <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                  Ex : 15, 20, 30 ou 45 minutes. Affiché pour l&apos;option &quot;Dès que possible&quot;.
                </p>
              </div>

              <label className="flex items-start gap-3 p-3.5 border border-[var(--border)] rounded-xl cursor-pointer bg-[var(--input-bg)]">
                <input
                  type="checkbox"
                  disabled={!isOwner}
                  checked={formData.requirePickupConfirmation}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      requirePickupConfirmation: e.target.checked,
                    })
                  }
                  className="mt-0.5 rounded text-[#D94E28] focus:ring-[#D94E28]"
                />
                <div>
                  <span className="font-bold block">
                    Exiger une confirmation téléphonique / validation manuelle
                  </span>
                  <span className="text-[var(--muted-foreground)]">
                    Active un contrôle renforcé anti-no-show : l&apos;équipe peut rappeler le client avant de lancer la préparation.
                  </span>
                </div>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Bloc 5 : Objectifs de temps de préparation KDS (Codes Couleur) */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#F59E0B]" />
          Objectifs de temps de préparation KDS (Codes Couleur)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">
              Seuil Attention / Orange (min)
            </label>
            <input
              type="number"
              min="1"
              max="120"
              disabled={!isOwner}
              value={formData.kdsWarnMinutes}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  kdsWarnMinutes: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">
              Seuil Urgent / Rouge (min)
            </label>
            <input
              type="number"
              min={formData.kdsWarnMinutes + 1}
              max="180"
              disabled={!isOwner}
              value={formData.kdsUrgentMinutes}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  kdsUrgentMinutes: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] disabled:opacity-60 font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 font-bold">
            Dans les temps : &lt; {formData.kdsWarnMinutes} min
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-400 font-bold">
            Attention : {formData.kdsWarnMinutes}–{formData.kdsUrgentMinutes} min
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-rose-600/25 text-rose-400 font-bold">
            En retard : &gt; {formData.kdsUrgentMinutes} min
          </span>
        </div>
      </div>

      {isOwner && (
        <button
          type="submit"
          disabled={isPending}
          className="px-6 py-3 bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-2 shadow-xs disabled:opacity-50"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Enregistrer les modifications
        </button>
      )}
    </form>
  );
}
