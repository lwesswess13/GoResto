"use client";

import React from "react";
import { X, Minus, Plus, Send, Loader2, Lock, Sparkles } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";
import type {
  UpsellSuggestionDTO,
  ActivePromoBannerDTO,
} from "@/modules/qr/upsell";

export interface QrCartLine {
  localId: string;
  menuItemId: string;
  nameFr: string;
  variantId: string | null;
  variantName: string | null;
  modifierOptionIds: string[];
  modifiersLabel: string | null;
  unitPriceDZD: number;
  quantity: number;
  notes?: string;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: QrCartLine[];
  onUpdateQty: (localId: string, delta: number) => void;
  requiresPin: boolean;
  sessionPin: string;
  onChangePin: (pin: string) => void;
  guestNote: string;
  onChangeGuestNote: (note: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string | null;
  upsellItems?: UpsellSuggestionDTO[];
  activePromo?: ActivePromoBannerDTO | null;
  onAddUpsell?: (item: UpsellSuggestionDTO) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  requiresPin,
  sessionPin,
  onChangePin,
  guestNote,
  onChangeGuestNote,
  onSubmit,
  submitting,
  error,
  upsellItems = [],
  activePromo = null,
  onAddUpsell,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const totalDZD = items.reduce(
    (sum, item) => sum + item.unitPriceDZD * item.quantity,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Votre commande"
    >
      <div className="w-full max-w-lg rounded-t-3xl border-t border-border bg-card p-5 text-foreground shadow-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <h2 className="text-base font-extrabold">Récapitulatif de table</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panier"
            className="rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {items.map((item) => (
            <div
              key={item.localId}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold truncate">{item.nameFr}</p>
                {(item.variantName || item.modifiersLabel) && (
                  <p className="text-[11px] text-muted-foreground truncate">
                    {[item.variantName, item.modifiersLabel]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {item.notes && (
                  <p className="text-[11px] italic text-amber-300/80 truncate">
                    “{item.notes}”
                  </p>
                )}
                <p className="mt-0.5 text-xs font-extrabold text-[#F59E0B]">
                  {formatDZD(item.unitPriceDZD * item.quantity)}
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-border bg-card px-2 py-1">
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.localId, -1)}
                  aria-label="Retirer"
                  className="p-1 text-muted-foreground hover:text-white"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center text-xs font-bold tabular-nums">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.localId, 1)}
                  aria-label="Ajouter"
                  className="p-1 text-[#F59E0B] hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {activePromo && (
            <div className="rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3 space-y-1">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#F59E0B]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Offre du moment : {activePromo.title}
                </span>
                <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-black text-[#0F0E0D]">
                  {activePromo.discountLabel}
                </span>
              </div>
              {activePromo.remainingDZD > 0 ? (
                <p className="text-[11px] font-semibold text-amber-200">
                  Plus que{" "}
                  <strong className="text-white">
                    {formatDZD(activePromo.remainingDZD)}
                  </strong>{" "}
                  pour débloquer cette offre !
                </p>
              ) : (
                <p className="text-[11px] font-semibold text-emerald-300">
                  Offre débloquée sur cette commande !
                </p>
              )}
            </div>
          )}

          {upsellItems.length > 0 && onAddUpsell && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                Complétez votre commande
              </p>
              <div className="grid grid-cols-1 gap-2">
                {upsellItems.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{u.nameFr}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {u.reason ? `${u.reason} · ` : ""}
                        <span className="font-mono text-[#F59E0B]">
                          {formatDZD(u.priceDZD)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddUpsell(u)}
                      className="shrink-0 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-2.5 py-1.5 text-[11px] font-extrabold text-[#F59E0B] hover:bg-[#F59E0B]/25 cursor-pointer"
                    >
                      + Ajouter
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="qr-guest-note"
              className="mb-1.5 block text-xs font-bold text-muted-foreground"
            >
              Une précision pour la cuisine ?
            </label>
            <input
              id="qr-guest-note"
              type="text"
              value={guestNote}
              onChange={(e) => onChangeGuestNote(e.target.value)}
              placeholder="Ex: sans oignon, bien cuit, allergies..."
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-[#A8A095]/50 focus:border-[#F59E0B] focus:outline-none"
            />
          </div>

          {requiresPin && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
              <label
                htmlFor="qr-session-pin"
                className="flex items-center gap-1.5 text-xs font-bold text-amber-300"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Code PIN de sécurité de la table (4 chiffres)</span>
              </label>
              <input
                id="qr-session-pin"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={sessionPin}
                onChange={(e) =>
                  onChangePin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="Ex: 4821"
                className="w-full rounded-xl border border-amber-500/30 bg-card px-3.5 py-2 text-center font-mono text-base font-extrabold tracking-[0.4em] text-foreground focus:border-[#F59E0B] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-border pt-3.5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Total estimé</span>
            <span className="text-lg font-extrabold text-[#F59E0B] tabular-nums">
              {formatDZD(totalDZD)}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting || items.length === 0}
            onClick={onSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-3.5 text-sm font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Envoyer en cuisine</span>
          </button>
        </div>
      </div>
    </div>
  );
}
