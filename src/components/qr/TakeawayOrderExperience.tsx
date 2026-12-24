"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  CheckCircle2,
  Clock,
  ChevronLeft,
  X,
  Plus,
  Minus,
  Send,
  Loader2,
  Phone,
  User,
} from "lucide-react";
import { MenuCategoryTabs } from "./MenuCategoryTabs";
import { DishCard, QrDishItem } from "./DishCard";
import { QrCartLine } from "./CartDrawer";
import { QrCategoryWithDishes } from "./QrOrderExperience";
import { formatDZD } from "@/lib/algeria-formatters";
import { submitTakeawayOrder } from "@/modules/qr/takeaway-actions";

interface TakeawayOrderExperienceProps {
  restaurantId: string;
  restaurantSlug: string;
  restaurantName: string;
  restaurantAddress: string;
  defaultPrepTimeMinutes: number;
  accountName: string;
  accountPhone: string;
  categories: QrCategoryWithDishes[];
}

function buildTimeSlots(prepMinutes: number): string[] {
  const now = new Date();
  const earliest = new Date(now.getTime() + prepMinutes * 60_000);
  const startMinutes =
    Math.ceil((earliest.getHours() * 60 + earliest.getMinutes()) / 15) * 15;

  const slots: string[] = [];
  for (let m = startMinutes; m <= 23 * 60 + 30; m += 15) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    if (h >= 24) break;
    slots.push(`${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`);
  }
  return slots;
}

export function TakeawayOrderExperience({
  restaurantId,
  restaurantSlug,
  restaurantName,
  restaurantAddress,
  defaultPrepTimeMinutes,
  accountName,
  accountPhone,
  categories,
}: TakeawayOrderExperienceProps) {
  const [activeCategoryId, setActiveCategoryId] = useState("ALL");
  const [cart, setCart] = useState<QrCartLine[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Checkout fields (pre-filled from logged-in account)
  const [customerName, setCustomerName] = useState(accountName);
  const [customerPhone, setCustomerPhone] = useState(accountPhone);
  const [pickupMode, setPickupMode] = useState<"ASAP" | "SLOT">("ASAP");
  const availableSlots = useMemo(
    () => buildTimeSlots(defaultPrepTimeMinutes),
    [defaultPrepTimeMinutes]
  );
  const [pickupSlotTime, setPickupSlotTime] = useState(
    availableSlots[0] ?? ""
  );
  const [guestNote, setGuestNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Confirmation state
  const [confirmation, setConfirmation] = useState<{
    pickupCode: string;
    pickupTime: string;
    totalAmountDZD: number;
    items: QrCartLine[];
  } | null>(null);

  // Modal personnalisation d'un plat
  const [customizingDish, setCustomizingDish] = useState<QrDishItem | null>(
    null
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null
  );
  const [selectedModIds, setSelectedModIds] = useState<string[]>([]);
  const [itemNote, setItemNote] = useState("");

  const addLineToCart = (
    dish: QrDishItem,
    variantId: string | null,
    variantName: string | null,
    modifierOptionIds: string[],
    modifiersLabel: string | null,
    unitPriceDZD: number,
    notes: string
  ) => {
    const signature = `${dish.id}:${variantId ?? "none"}:${modifierOptionIds
      .slice()
      .sort()
      .join(",")}:${notes.trim()}`;

    setCart((prev) => {
      const existing = prev.find((l) => l.localId === signature);
      if (existing) {
        return prev.map((l) =>
          l.localId === signature ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          localId: signature,
          menuItemId: dish.id,
          nameFr: dish.nameFr,
          variantId,
          variantName,
          modifierOptionIds,
          modifiersLabel,
          unitPriceDZD,
          quantity: 1,
          notes: notes.trim() || undefined,
        },
      ];
    });
  };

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

  const handleConfirmCustomization = () => {
    if (!customizingDish) return;
    const chosenVar = customizingDish.variants.find(
      (v) => v.id === selectedVariantId
    );
    const chosenMods: { id: string; name: string; priceDeltaDZD: number }[] = [];
    for (const mg of customizingDish.modifierGroups) {
      for (const opt of mg.options) {
        if (selectedModIds.includes(opt.id)) {
          chosenMods.push(opt);
        }
      }
    }
    const unitPriceDZD =
      customizingDish.priceDZD +
      (chosenVar?.priceDeltaDZD ?? 0) +
      chosenMods.reduce((s, m) => s + m.priceDeltaDZD, 0);

    addLineToCart(
      customizingDish,
      chosenVar?.id ?? null,
      chosenVar?.name ?? null,
      chosenMods.map((m) => m.id),
      chosenMods.length > 0 ? chosenMods.map((m) => m.name).join(", ") : null,
      unitPriceDZD,
      itemNote
    );
    setCustomizingDish(null);
  };

  const handleUpdateQty = (localId: string, delta: number) => {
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

  const cartCount = cart.reduce((s, l) => s + l.quantity, 0);
  const cartTotalDZD = cart.reduce(
    (s, l) => s + l.unitPriceDZD * l.quantity,
    0
  );

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setError(null);
    setSubmitting(true);

    const res = await submitTakeawayOrder({
      restaurantId,
      customerName,
      customerPhone,
      pickupMode,
      pickupSlotTime: pickupMode === "SLOT" ? pickupSlotTime : undefined,
      guestNote: guestNote.trim() || undefined,
      clientMutationId:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        variantId: c.variantId,
        modifierOptionIds: c.modifierOptionIds,
        quantity: c.quantity,
        notes: c.notes,
      })),
    });

    setSubmitting(false);

    if (!res.success || !res.pickupCode || !res.pickupTime) {
      setError(res.error ?? "Impossible d'envoyer la commande.");
      return;
    }

    setConfirmation({
      pickupCode: res.pickupCode,
      pickupTime: res.pickupTime,
      totalAmountDZD: res.totalAmountDZD ?? cartTotalDZD,
      items: [...cart],
    });
    setCart([]);
    setIsCheckoutOpen(false);
  };

  if (confirmation) {
    const formattedPickup = new Date(confirmation.pickupTime).toLocaleTimeString(
      "fr-FR",
      { hour: "2-digit", minute: "2-digit" }
    );

    return (
      <div className="min-h-screen bg-card text-foreground flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-2xl space-y-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F59E0B]">
              Commande Click &amp; Collect confirmée
            </p>
            <h1 className="text-2xl font-black">{restaurantName}</h1>
            <p className="text-xs text-muted-foreground">{restaurantAddress}</p>
          </div>

          <div className="rounded-2xl border border-[#F59E0B]/40 bg-gradient-to-br from-[#D94E28]/20 to-[#F59E0B]/15 p-5 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
              Code de retrait
            </p>
            <p className="text-4xl font-black tracking-wider text-white font-mono">
              #{confirmation.pickupCode.replace(/^#/, "")}
            </p>
            <p className="text-xs text-foreground/90 font-medium">
              Présentez ce code au comptoir pour récupérer votre commande
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-foreground">
              <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Retrait estimé vers {formattedPickup}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 text-left space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Récapitulatif
            </p>
            <div className="space-y-1.5 text-xs">
              {confirmation.items.map((item) => (
                <div
                  key={item.localId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-foreground">
                    <strong className="text-[#F59E0B]">{item.quantity}×</strong>{" "}
                    {item.nameFr}
                    {item.variantName ? ` (${item.variantName})` : ""}
                  </span>
                  <span className="font-mono font-bold text-muted-foreground">
                    {formatDZD(item.unitPriceDZD * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-border pt-2.5 flex items-center justify-between text-sm font-extrabold">
              <span>Total à régler au comptoir</span>
              <span className="text-[#F59E0B]">
                {formatDZD(confirmation.totalAmountDZD)}
              </span>
            </div>
          </div>

          <Link
            href={`/restaurant/${restaurantSlug}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] py-3.5 text-sm font-extrabold text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Retour à la page du restaurant
          </Link>
        </div>
      </div>
    );
  }

  const visibleCategories =
    activeCategoryId === "ALL"
      ? categories
      : categories.filter((c) => c.id === activeCategoryId);

  return (
    <div className="min-h-screen bg-card text-foreground pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/restaurant/${restaurantSlug}`}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-[#F59E0B] mb-0.5"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Retour au restaurant
            </Link>
            <h1 className="text-lg font-black truncate">{restaurantName}</h1>
          </div>

          <div className="shrink-0 flex items-center gap-1.5 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-3 py-1.5 text-xs font-extrabold text-[#F59E0B]">
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>À emporter · ~{defaultPrepTimeMinutes} min</span>
          </div>
        </div>

        <MenuCategoryTabs
          categories={[
            { id: "ALL", nameFr: "Tout le menu" },
            ...categories.map((c) => ({ id: c.id, nameFr: c.nameFr })),
          ]}
          activeCategoryId={activeCategoryId}
          onSelect={setActiveCategoryId}
        />
      </header>

      {/* Liste des plats */}
      <main className="mx-auto max-w-3xl px-4 py-5 space-y-6">
        {visibleCategories.length > 0 ? (
          visibleCategories.map((category) => (
            <section key={category.id} className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h2 className="text-sm font-black uppercase tracking-wider text-[#F59E0B]">
                  {category.nameFr}
                </h2>
                <span className="text-xs font-bold text-muted-foreground">
                  {category.items.length} article{category.items.length > 1 ? "s" : ""}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {category.items.map((dish) => (
                  <DishCard
                    key={dish.id}
                    dish={dish}
                    onAdd={openDishCustomization}
                  />
                ))}
              </div>
            </section>
          ))
        ) : (
          <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Le menu n&apos;est pas encore disponible pour la commande à emporter.
          </div>
        )}
      </main>

      {/* Barre panier flottante */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-40 px-4">
          <div className="mx-auto max-w-3xl">
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="w-full rounded-2xl bg-gradient-to-r from-[#D94E28] to-[#F59E0B] px-5 py-4 text-white shadow-2xl flex items-center justify-between font-extrabold text-sm hover:brightness-110 transition-all"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-black/25 px-2 text-xs font-black">
                  {cartCount}
                </span>
                <span>Finaliser la commande à emporter</span>
              </span>
              <span className="font-mono">{formatDZD(cartTotalDZD)}</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal personnalisation plat */}
      {customizingDish && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-border bg-card p-5 text-foreground shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-black">{customizingDish.nameFr}</h2>
                <p className="text-xs font-bold text-[#F59E0B]">
                  {formatDZD(customizingDish.priceDZD)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingDish(null)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {customizingDish.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Format / Variante
                </p>
                <div className="space-y-1.5">
                  {customizingDish.variants
                    .filter((v) => v.isAvailable)
                    .map((v) => (
                      <label
                        key={v.id}
                        className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="variant"
                            checked={selectedVariantId === v.id}
                            onChange={() => setSelectedVariantId(v.id)}
                            className="accent-[#F59E0B]"
                          />
                          <span className="font-semibold">{v.name}</span>
                        </span>
                        {v.priceDeltaDZD !== 0 && (
                          <span className="font-mono text-[#F59E0B]">
                            +{formatDZD(v.priceDeltaDZD)}
                          </span>
                        )}
                      </label>
                    ))}
                </div>
              </div>
            )}

            {customizingDish.modifierGroups.map((mg) => (
              <div key={mg.id} className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {mg.name}
                </p>
                <div className="space-y-1.5">
                  {mg.options
                    .filter((o) => o.isAvailable)
                    .map((opt) => {
                      const checked = selectedModIds.includes(opt.id);
                      return (
                        <label
                          key={opt.id}
                          className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5 text-xs cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedModIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== opt.id)
                                    : [...prev, opt.id]
                                )
                              }
                              className="accent-[#F59E0B]"
                            />
                            <span className="font-semibold">{opt.name}</span>
                          </span>
                          {opt.priceDeltaDZD !== 0 && (
                            <span className="font-mono text-[#F59E0B]">
                              +{formatDZD(opt.priceDeltaDZD)}
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            ))}

            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">
                Note pour ce plat (optionnel)
              </label>
              <input
                type="text"
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder="Ex: sans oignons, sauce à part..."
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-white placeholder:text-[#A8A095]"
              />
            </div>

            <button
              type="button"
              onClick={handleConfirmCustomization}
              className="w-full rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] py-3.5 text-sm font-extrabold text-white transition-colors"
            >
              Ajouter au panier
            </button>
          </div>
        </div>
      )}

      {/* Drawer Checkout Click & Collect */}
      {isCheckoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Finaliser votre commande à emporter"
        >
          <form
            onSubmit={handleSubmitOrder}
            className="w-full max-w-lg rounded-t-3xl border-t border-border bg-card p-5 text-foreground shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#F59E0B]" />
                Votre commande à emporter
              </h2>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {/* Articles */}
              <div className="space-y-2">
                {cart.map((item) => (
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
                      <p className="mt-0.5 text-xs font-extrabold text-[#F59E0B]">
                        {formatDZD(item.unitPriceDZD * item.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.localId, -1)}
                        className="rounded-lg bg-muted p-1.5 hover:bg-zinc-200 dark:hover:bg-white/10"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.localId, 1)}
                        className="rounded-lg bg-muted p-1.5 hover:bg-zinc-200 dark:hover:bg-white/10"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coordonnées du compte connecté */}
              {accountName && accountPhone ? (
                <div className="rounded-xl border border-border bg-card px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <User className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Commande au nom de</span>
                    <strong className="text-white">{accountName}</strong>
                  </span>
                  <span className="font-mono text-muted-foreground">
                    {accountPhone}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {!accountName && (
                    <div>
                      <label className="block font-bold text-muted-foreground mb-1">
                        Votre nom *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ex: Karim Benali"
                          className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2.5 text-white placeholder:text-[#A8A095]/60"
                        />
                        <User className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
                      </div>
                    </div>
                  )}

                  {!accountPhone && (
                    <div>
                      <label className="block font-bold text-muted-foreground mb-1">
                        Téléphone *
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          required
                          minLength={8}
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="0550 12 34 56"
                          className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2.5 font-mono text-white placeholder:text-[#A8A095]/60"
                        />
                        <Phone className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Créneau de retrait */}
              <div className="space-y-2 text-xs">
                <label className="block font-bold text-muted-foreground">
                  Créneau de retrait
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPickupMode("ASAP")}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      pickupMode === "ASAP"
                        ? "border-[#F59E0B] bg-[#F59E0B]/15 text-white"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    <span className="font-extrabold block">
                      Dès que possible
                    </span>
                    <span className="text-[11px] opacity-80">
                      Env. {defaultPrepTimeMinutes} min
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={availableSlots.length === 0}
                    onClick={() => setPickupMode("SLOT")}
                    className={`rounded-xl border p-3 text-left transition-colors disabled:opacity-40 ${
                      pickupMode === "SLOT"
                        ? "border-[#F59E0B] bg-[#F59E0B]/15 text-white"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    <span className="font-extrabold block">
                      Choisir un créneau
                    </span>
                    <span className="text-[11px] opacity-80">
                      Dans la journée
                    </span>
                  </button>
                </div>

                {pickupMode === "SLOT" && availableSlots.length > 0 && (
                  <select
                    value={pickupSlotTime}
                    onChange={(e) => setPickupSlotTime(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-mono text-white"
                  >
                    {availableSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        Retrait à {slot}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-muted-foreground mb-1">
                  Note pour la cuisine (optionnel)
                </label>
                <input
                  type="text"
                  value={guestNote}
                  onChange={(e) => setGuestNote(e.target.value)}
                  placeholder="Ex: couverts jetables, allergies..."
                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-white placeholder:text-[#A8A095]/60"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-300">
                  {error}
                </div>
              )}
            </div>

            <div className="border-t border-border pt-3.5 space-y-3">
              <div className="flex items-center justify-between text-sm font-extrabold">
                <span>Total à régler au comptoir</span>
                <span className="text-[#F59E0B] font-mono">
                  {formatDZD(cartTotalDZD)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="w-full rounded-2xl bg-gradient-to-r from-[#D94E28] to-[#F59E0B] py-3.5 text-sm font-extrabold text-white flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Confirmer la commande à emporter
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
