"use client";

import { useState, useTransition } from "react";
import { DiscountType } from "@prisma/client";
import {
  createPromotionAction,
  deletePromotionAction,
  togglePromotionAction,
} from "@/modules/pro/promo-actions";
import { Sparkles, Plus, Trash2, Power } from "lucide-react";

export interface PromotionItemDTO {
  id: string;
  name: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderDZD: number;
  isActive: boolean;
  validUntil: string | null;
}

interface PromotionsManagerClientProps {
  restaurantId: string;
  initialPromotions: PromotionItemDTO[];
}

export function PromotionsManagerClient({
  restaurantId,
  initialPromotions,
}: PromotionsManagerClientProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrderDZD, setMinOrderDZD] = useState("0");
  const [validUntil, setValidUntil] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await createPromotionAction({
        restaurantId,
        name,
        code,
        discountType,
        discountValue: Number(discountValue) || 0,
        minOrderDZD: Number(minOrderDZD) || 0,
        validUntil: validUntil || null,
      });

      if (!res.success) {
        setFeedback(res.error ?? "Erreur lors de la création.");
        return;
      }

      setName("");
      setCode("");
      setValidUntil("");
      setFeedback("Offre publiée ! Elle est maintenant visible sur GoResto.");
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 space-y-4 shadow-xs"
      >
        <h2 className="text-sm font-extrabold flex items-center gap-2">
          <Plus className="h-4 w-4 text-[#D94E28]" />
          Nouvelle Offre Exclusive GoResto
        </h2>

        {feedback && (
          <div className="p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-semibold">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Titre de l&apos;offre
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: -20% Midi Étudiants"
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Code Promo
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ex: MIDI20"
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-mono font-bold uppercase"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Type de remise
            </label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-semibold"
            >
              <option value="PERCENT">Pourcentage (%)</option>
              <option value="FIXED_DZD">Montant fixe (DA)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Valeur ({discountType === "PERCENT" ? "%" : "DA"})
            </label>
            <input
              type="number"
              min={1}
              required
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Minimum commande (DA)
            </label>
            <input
              type="number"
              min={0}
              value={minOrderDZD}
              onChange={(e) => setMinOrderDZD(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Valable jusqu&apos;au (optionnel)
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] text-xs font-semibold"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="px-5 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold transition-colors disabled:opacity-50"
        >
          {isPending ? "Enregistrement..." : "Publier l'offre"}
        </button>
      </form>

      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-sm font-extrabold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D94E28]" />
            Vos Offres ({initialPromotions.length})
          </h2>
        </div>

        {initialPromotions.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--muted-foreground)]">
            Aucune offre créée pour le moment. Publiez une promotion pour attirer plus de clients !
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {initialPromotions.map((promo) => (
              <div
                key={promo.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{promo.name}</span>
                    <span className="px-2 py-0.5 rounded bg-[#D94E28]/10 text-[#D94E28] font-mono text-xs font-extrabold">
                      {promo.code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black">
                      {promo.discountType === "PERCENT"
                        ? `-${promo.discountValue}%`
                        : `-${promo.discountValue} DA`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                    {promo.minOrderDZD > 0
                      ? `Min. ${promo.minOrderDZD.toLocaleString("fr-DZ")} DA`
                      : "Sans minimum"}
                    {promo.validUntil
                      ? ` • Expire le ${promo.validUntil.slice(0, 10)}`
                      : " • Durée illimitée"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await togglePromotionAction(
                          restaurantId,
                          promo.id,
                          !promo.isActive
                        );
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                      promo.isActive
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                        : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border-[var(--border)]"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {promo.isActive ? "Active" : "En pause"}
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deletePromotionAction(restaurantId, promo.id);
                      })
                    }
                    className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                    title="Supprimer l'offre"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
