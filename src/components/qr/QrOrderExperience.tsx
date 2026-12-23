"use client";

import React, { useState, useEffect } from "react";
import {
  Bell,
  Receipt,
  ShoppingBag,
  CheckCircle2,
  ChefHat,
  UtensilsCrossed,
  X,
  PlusCircle,
  Sparkles,
  Plus,
} from "lucide-react";
import { MenuCategoryTabs } from "./MenuCategoryTabs";
import { DishCard, QrDishItem } from "./DishCard";
import { CartDrawer, QrCartLine } from "./CartDrawer";
import { formatDZD } from "@/lib/algeria-formatters";
import { callWaiter, requestBill, submitQrOrder } from "@/modules/qr/actions";
import {
  getCartUpsellSuggestions,
  UpsellSuggestionDTO,
  ActivePromoBannerDTO,
} from "@/modules/qr/upsell";

interface LiveSyncedOrder {
  id: string;
  status: string;
  subtotalDZD: number;
  discountDZD: number;
  promoDiscountDZD: number;
  goPointsDiscountDZD: number;
  totalAmountDZD: number;
  items: {
    id: string;
    menuItemName: string;
    variantName: string | null;
    quantity: number;
    unitPriceDZD: number;
    totalPriceDZD: number;
    status: "QUEUED" | "COOKING" | "READY" | "SERVED";
    notes: string | null;
  }[];
}

const ITEM_STATUS_LABELS: Record<
  LiveSyncedOrder["items"][number]["status"],
  { label: string; className: string }
> = {
  QUEUED: {
    label: "Envoyé",
    className: "bg-slate-700/60 text-slate-200",
  },
  COOKING: {
    label: "En préparation",
    className: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
  },
  READY: {
    label: "Prêt / En cours de service",
    className: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
  },
  SERVED: {
    label: "Servi",
    className: "bg-emerald-600/30 text-emerald-200",
  },
};

export interface QrCategoryWithDishes {
  id: string;
  nameFr: string;
  items: QrDishItem[];
}

interface QrOrderExperienceProps {
  qrToken: string;
  restaurantId: string;
  restaurantName: string;
  tableName: string;
  requiresPin: boolean;
  categories: QrCategoryWithDishes[];
  initialOrderStatus?: string | null;
}

export function QrOrderExperience({
  qrToken,
  restaurantId,
  restaurantName,
  tableName,
  requiresPin,
  categories,
  initialOrderStatus = null,
}: QrOrderExperienceProps) {
  const [activeCategoryId, setActiveCategoryId] = useState(
    categories[0]?.id ?? ""
  );
  const [cart, setCart] = useState<QrCartLine[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [guestNote, setGuestNote] = useState("");
  const [sessionPin, setSessionPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // État suivi live après envoi
  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(initialOrderStatus);
  const [assistanceFeedback, setAssistanceFeedback] = useState<string | null>(null);
  const [showBillOptions, setShowBillOptions] = useState(false);

  // Modal personnalisation d'un plat (variantes / suppléments)
  const [customizingDish, setCustomizingDish] = useState<QrDishItem | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedModIds, setSelectedModIds] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState("");
  const [upsells, setUpsells] = useState<UpsellSuggestionDTO[]>([]);
  const [activePromo, setActivePromo] = useState<ActivePromoBannerDTO | null>(
    null
  );
  const [liveOrder, setLiveOrder] = useState<LiveSyncedOrder | null>(null);

  useEffect(() => {
    const ids = Array.from(new Set(cart.map((c) => c.menuItemId)));
    const currentTotal = cart.reduce(
      (s, c) => s + c.unitPriceDZD * c.quantity,
      0
    );
    let active = true;
    getCartUpsellSuggestions(restaurantId, ids, currentTotal)
      .then((res) => {
        if (active) {
          setUpsells(res.items);
          setActivePromo(res.activePromo);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [restaurantId, cart]);

  // Synchronisation temps réel Client <-> Serveur <-> Table (polling léger 4s)
  useEffect(() => {
    let active = true;
    const syncTable = async () => {
      try {
        const res = await fetch(
          `/api/table-session?qrToken=${encodeURIComponent(qrToken)}`,
          { cache: "no-store" }
        );
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data?.status) setLiveStatus(data.status);
        if (data?.activeOrder) setLiveOrder(data.activeOrder);
      } catch {
        // Silencieux en cas de micro-coupure
      }
    };

    void syncTable();
    const timer = setInterval(syncTable, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [qrToken, submittedOrderId]);

  const openDishCustomization = (dish: QrDishItem) => {
    const hasOptions =
      dish.variants.length > 0 || dish.modifierGroups.length > 0;
    if (!hasOptions) {
      addLineToCart(dish, null, null, [], null, dish.priceDZD, "");
      return;
    }
    const defaultVar =
      dish.variants.find((v) => v.isDefault && v.isAvailable) ??
      dish.variants.find((v) => v.isAvailable) ??
      null;
    setSelectedVariantId(defaultVar?.id ?? null);
    setSelectedModIds([]);
    setItemNote("");
    setCustomizingDish(dish);
  };

  const addLineToCart = (
    dish: QrDishItem,
    variantId: string | null,
    variantName: string | null,
    modifierOptionIds: string[],
    modifiersLabel: string | null,
    unitPriceDZD: number,
    notes: string
  ) => {
    const key = `${dish.id}:${variantId ?? ""}:${modifierOptionIds.sort().join(",")}:${notes}`;
    setCart((prev) => {
      const idx = prev.findIndex((p) => p.localId === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          localId: key,
          menuItemId: dish.id,
          nameFr: dish.nameFr,
          variantId,
          variantName,
          modifierOptionIds,
          modifiersLabel,
          unitPriceDZD,
          quantity: 1,
          notes: notes || undefined,
        },
      ];
    });
  };

  const confirmCustomizedDish = () => {
    if (!customizingDish) return;
    const variant = customizingDish.variants.find(
      (v) => v.id === selectedVariantId
    );
    const allOpts = customizingDish.modifierGroups.flatMap((g) => g.options);
    const chosenOpts = allOpts.filter((o) => selectedModIds.includes(o.id));
    const unitPriceDZD =
      customizingDish.priceDZD +
      (variant?.priceDeltaDZD ?? 0) +
      chosenOpts.reduce((s, o) => s + o.priceDeltaDZD, 0);

    addLineToCart(
      customizingDish,
      variant?.id ?? null,
      variant?.name ?? null,
      chosenOpts.map((o) => o.id),
      chosenOpts.length > 0 ? chosenOpts.map((o) => o.name).join(", ") : null,
      unitPriceDZD,
      itemNote.trim()
    );
    setCustomizingDish(null);
  };

  const updateCartQty = (localId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.localId === localId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleSubmitOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setError(null);

    const clientMutationId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

    const res = await submitQrOrder({
      qrToken,
      sessionPin: requiresPin ? sessionPin : undefined,
      guestNote,
      clientMutationId,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        variantId: c.variantId,
        modifierOptionIds: c.modifierOptionIds,
        quantity: c.quantity,
        notes: c.notes,
      })),
    });

    setSubmitting(false);
    if (res.success && res.orderId) {
      setSubmittedOrderId(res.orderId);
      setLiveStatus("IN_PREPARATION");
      setCart([]);
      setGuestNote("");
      setIsCartOpen(false);
    } else {
      setError(res.error ?? "Impossible d'envoyer la commande.");
    }
  };

  const handleCallWaiter = async () => {
    const res = await callWaiter(qrToken);
    setAssistanceFeedback(
      res.success
        ? "Le serveur arrive à votre table !"
        : res.error ?? "Erreur"
    );
    setTimeout(() => setAssistanceFeedback(null), 4000);
  };

  const handleRequestBill = async (pref: "CASH" | "CARD") => {
    setShowBillOptions(false);
    const res = await requestBill(qrToken, pref);
    setAssistanceFeedback(
      res.success
        ? `Addition demandée (${pref === "CASH" ? "Espèces" : "Carte CIB/Edahabia"}).`
        : res.error ?? "Erreur"
    );
    setTimeout(() => setAssistanceFeedback(null), 5000);
  };

  const totalCount = cart.reduce((s, c) => s + c.quantity, 0);
  const totalDZD = cart.reduce((s, c) => s + c.unitPriceDZD * c.quantity, 0);
  const activeCategory =
    categories.find((c) => c.id === activeCategoryId) ?? categories[0];

  // Écran de suivi live après envoi en cuisine
  if (submittedOrderId) {
    const stepIndex =
      liveStatus === "SERVED" || liveStatus === "PAID"
        ? 3
        : liveStatus === "IN_PREPARATION" || liveStatus === "READY"
          ? 2
          : 1;

    return (
      <div className="min-h-screen bg-[#0F0E0D] px-4 py-8 text-[#F6F2EB] flex flex-col items-center justify-center">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/20 bg-[#1A1715] p-6 text-center space-y-6 shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D]">
            <ChefHat className="h-7 w-7" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-extrabold">
              Commande envoyée en cuisine !
            </h1>
            <p className="text-xs text-[#A8A095]">
              Table {tableName} — {restaurantName}
            </p>
          </div>

          {/* Barre de progression live */}
          <div className="grid grid-cols-3 gap-2 text-xs font-bold">
            {[
              { step: 1, label: "Reçue" },
              { step: 2, label: "En préparation" },
              { step: 3, label: "Servie" },
            ].map((s) => (
              <div
                key={s.step}
                className={`rounded-xl border p-2.5 transition ${
                  stepIndex >= s.step
                    ? "border-amber-500/50 bg-amber-500/15 text-[#F59E0B]"
                    : "border-white/5 bg-[#12100E] text-[#A8A095]/50"
                }`}
              >
                <CheckCircle2 className="mx-auto mb-1 h-4 w-4" />
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          {liveOrder && liveOrder.items.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#12100E] p-3.5 text-left space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                Commande de la table en direct
              </p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {liveOrder.items.map((it) => {
                  const st = ITEM_STATUS_LABELS[it.status];
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">
                        <strong className="text-[#F59E0B]">
                          {it.quantity}×
                        </strong>{" "}
                        {it.menuItemName}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${st.className}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-white/10 pt-2 space-y-1 text-xs">
                <div className="flex justify-between text-[#A8A095]">
                  <span>Sous-total</span>
                  <span className="font-mono">
                    {formatDZD(liveOrder.subtotalDZD)}
                  </span>
                </div>
                {liveOrder.promoDiscountDZD > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Remise Promo</span>
                    <span className="font-mono">
                      -{formatDZD(liveOrder.promoDiscountDZD)}
                    </span>
                  </div>
                )}
                {liveOrder.goPointsDiscountDZD > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Remise GoPoints</span>
                    <span className="font-mono">
                      -{formatDZD(liveOrder.goPointsDiscountDZD)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-sm text-[#F59E0B] pt-1">
                  <span>Total net à payer</span>
                  <span className="font-mono">
                    {formatDZD(liveOrder.totalAmountDZD)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSubmittedOrderId(null)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-3.5 text-sm font-extrabold text-[#0F0E0D] cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Commander autre chose</span>
          </button>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleCallWaiter}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#12100E] py-2.5 text-xs font-bold text-[#F6F2EB]"
            >
              <Bell className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Appeler serveur</span>
            </button>
            <button
              type="button"
              onClick={() => handleRequestBill("CASH")}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#12100E] py-2.5 text-xs font-bold text-[#F6F2EB]"
            >
              <Receipt className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Addition</span>
            </button>
          </div>

          {assistanceFeedback && (
            <p className="text-xs font-semibold text-emerald-400">
              {assistanceFeedback}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F0E0D] pb-28 text-[#F6F2EB]">
      {/* Bandeau Table rassurant */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#12100E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#F59E0B]">
              Vous êtes à la Table {tableName}
            </p>
            <p className="truncate text-sm font-extrabold text-[#F6F2EB]">
              {restaurantName}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCallWaiter}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1A1715] px-3 py-1.5 text-[11px] font-bold text-[#F6F2EB] hover:border-amber-500/40"
            >
              <Bell className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span className="hidden sm:inline">Serveur</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBillOptions((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#1A1715] px-3 py-1.5 text-[11px] font-bold text-[#F6F2EB] hover:border-amber-500/40"
            >
              <Receipt className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Addition</span>
            </button>
          </div>
        </div>

        {showBillOptions && (
          <div className="mx-auto max-w-2xl border-t border-white/5 bg-[#1A1715] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#A8A095]">Régler par :</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleRequestBill("CASH")}
                className="rounded-lg bg-[#12100E] border border-white/10 px-3 py-1 font-bold hover:border-amber-500"
              >
                Espèces
              </button>
              <button
                type="button"
                onClick={() => handleRequestBill("CARD")}
                className="rounded-lg bg-[#12100E] border border-white/10 px-3 py-1 font-bold hover:border-amber-500"
              >
                Carte CIB / Edahabia
              </button>
            </div>
          </div>
        )}

        {assistanceFeedback && (
          <div className="bg-emerald-500/15 px-4 py-1.5 text-center text-xs font-semibold text-emerald-300">
            {assistanceFeedback}
          </div>
        )}
      </header>

      {/* Catégories Sticky */}
      <MenuCategoryTabs
        categories={categories.map((c) => ({ id: c.id, nameFr: c.nameFr }))}
        activeCategoryId={activeCategory?.id ?? ""}
        onSelect={setActiveCategoryId}
      />

      {/* Liste des plats */}
      <main className="mx-auto max-w-2xl px-4 py-5 space-y-3">
        {activeCategory ? (
          <>
            <h2 className="text-base font-extrabold text-[#F6F2EB]">
              {activeCategory.nameFr}
            </h2>
            {activeCategory.items.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#A8A095]">
                Aucun plat dans cette catégorie.
              </p>
            ) : (
              <div className="space-y-3">
                {activeCategory.items.map((dish) => (
                  <DishCard
                    key={dish.id}
                    dish={dish}
                    onAdd={openDishCustomization}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="py-16 text-center text-sm text-[#A8A095]">
            <UtensilsCrossed className="mx-auto mb-2 h-8 w-8 text-amber-500/30" />
            Menu en cours de mise à jour.
          </div>
        )}
      </main>

      {/* Accompagnement recommandé (Upsell IA / Co-occurrence) */}
      {upsells.length > 0 && (
        <section className="mx-auto max-w-2xl px-4 pb-4">
          <div className="rounded-2xl border border-amber-500/20 bg-[#1A1715] p-3.5 space-y-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Accompagnement recommandé</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {upsells.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#12100E] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#F6F2EB]">
                      {u.nameFr}
                    </p>
                    <p className="text-[11px] font-extrabold text-[#F59E0B] tabular-nums">
                      {formatDZD(u.priceDZD)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      addLineToCart(
                        {
                          id: u.id,
                          nameFr: u.nameFr,
                          description: null,
                          priceDZD: u.priceDZD,
                          imageUrl: u.imageUrl,
                          isAvailable: true,
                          variants: [],
                          modifierGroups: [],
                        },
                        null,
                        null,
                        [],
                        null,
                        u.priceDZD,
                        ""
                      )
                    }
                    aria-label={`Ajouter ${u.nameFr}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Barre panier flottante */}
      {totalCount > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-40 px-4">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="mx-auto flex w-full max-w-lg items-center justify-between rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-3.5 text-[#0F0E0D] shadow-2xl shadow-amber-500/30 transition hover:brightness-110 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="h-5 w-5" />
              <span className="text-sm font-extrabold">
                Voir le panier ({totalCount})
              </span>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              {formatDZD(totalDZD)}
            </span>
          </button>
        </div>
      )}

      {/* Modal personnalisation plat */}
      {customizingDish && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-t-3xl border-t border-white/10 bg-[#1A1715] p-5 text-[#F6F2EB] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">{customizingDish.nameFr}</h3>
              <button
                type="button"
                onClick={() => setCustomizingDish(null)}
                className="rounded-full p-1 text-[#A8A095] hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {customizingDish.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-[#A8A095]">
                  Format / Cuisson
                </p>
                <div className="flex flex-wrap gap-2">
                  {customizingDish.variants
                    .filter((v) => v.isAvailable)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                          selectedVariantId === v.id
                            ? "border-[#F59E0B] bg-amber-500/15 text-[#F59E0B]"
                            : "border-white/10 bg-[#12100E] text-[#F6F2EB]"
                        }`}
                      >
                        {v.name}
                        {v.priceDeltaDZD > 0 && ` (+${formatDZD(v.priceDeltaDZD)})`}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {customizingDish.modifierGroups.map((grp) => (
              <div key={grp.id} className="space-y-2">
                <p className="text-xs font-bold uppercase text-[#A8A095]">
                  {grp.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {grp.options
                    .filter((o) => o.isAvailable)
                    .map((o) => {
                      const active = selectedModIds.includes(o.id);
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() =>
                            setSelectedModIds((prev) =>
                              active
                                ? prev.filter((id) => id !== o.id)
                                : [...prev, o.id]
                            )
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                            active
                              ? "border-[#F59E0B] bg-amber-500/15 text-[#F59E0B]"
                              : "border-white/10 bg-[#12100E] text-[#F6F2EB]"
                          }`}
                        >
                          {o.name}
                          {o.priceDeltaDZD > 0 && ` (+${formatDZD(o.priceDeltaDZD)})`}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}

            <input
              type="text"
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              placeholder="Une précision pour ce plat ?"
              className="w-full rounded-xl border border-white/10 bg-[#12100E] px-3.5 py-2.5 text-sm text-[#F6F2EB] placeholder:text-[#A8A095]/50"
            />

            <button
              type="button"
              onClick={confirmCustomizedDish}
              className="w-full rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-3.5 text-sm font-extrabold text-[#0F0E0D]"
            >
              Ajouter au panier
            </button>
          </div>
        </div>
      )}

      {/* Drawer Panier */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQty={updateCartQty}
        requiresPin={requiresPin}
        sessionPin={sessionPin}
        onChangePin={setSessionPin}
        guestNote={guestNote}
        onChangeGuestNote={setGuestNote}
        onSubmit={handleSubmitOrder}
        submitting={submitting}
        error={error}
        upsellItems={upsells}
        activePromo={activePromo}
        onAddUpsell={(u) =>
          addLineToCart(
            {
              id: u.id,
              nameFr: u.nameFr,
              description: null,
              priceDZD: u.priceDZD,
              imageUrl: u.imageUrl,
              isAvailable: true,
              variants: [],
              modifierGroups: [],
            },
            null,
            null,
            [],
            null,
            u.priceDZD,
            ""
          )
        }
      />
    </div>
  );
}
