"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  Utensils,
  Bell,
  Receipt,
  Send,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Languages,
} from "lucide-react";
import {
  callWaiterAction,
  requestBillAction,
  submitTableOrderFromMenuAction,
} from "@/modules/pos/table-session-actions";
import { SelectedModifier } from "@/modules/pos/schemas";
import { PosCategoryDTO, PosMenuItemDTO } from "@/components/pro/PosTerminalClient";

interface TableCartLine {
  tempId: string;
  menuItemId: string;
  nameFr: string;
  unitPriceDZD: number;
  quantity: number;
  variantId: string | null;
  variantName: string | null;
  modifiers: SelectedModifier[];
  notes: string;
}

export interface TableMenuClientProps {
  restaurantName: string;
  tableName: string;
  qrToken: string;
  categories: PosCategoryDTO[];
}

export function TableMenuClient({
  restaurantName,
  tableName,
  qrToken,
  categories,
}: TableMenuClientProps) {
  const [lang, setLang] = useState<"fr" | "ar">("fr");
  const isAr = lang === "ar";
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [cart, setCart] = useState<TableCartLine[]>([]);
  const [configuringItem, setConfiguringItem] =
    useState<PosMenuItemDTO | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null
  );
  const [selectedModifiers, setSelectedModifiers] = useState<
    SelectedModifier[]
  >([]);
  const [itemNote, setItemNote] = useState<string>("");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === activeCategoryId) ?? categories[0],
    [categories, activeCategoryId]
  );

  const totalDZD = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.unitPriceDZD * item.quantity, 0),
    [cart]
  );

  const handleSelectItem = (item: PosMenuItemDTO) => {
    if (!item.isAvailable) return;
    if (item.variants.length === 0 && item.modifierGroups.length === 0) {
      setCart((prev) => [
        ...prev,
        {
          tempId: crypto.randomUUID(),
          menuItemId: item.id,
          nameFr: item.nameFr,
          unitPriceDZD: item.priceDZD,
          quantity: 1,
          variantId: null,
          variantName: null,
          modifiers: [],
          notes: "",
        },
      ]);
      return;
    }

    const defVariant =
      item.variants.find((v) => v.isDefault) ?? item.variants[0] ?? null;
    setConfiguringItem(item);
    setSelectedVariantId(defVariant?.id ?? null);
    setSelectedModifiers([]);
    setItemNote("");
  };

  const handleConfirmConfig = () => {
    if (!configuringItem) return;
    const variant = configuringItem.variants.find(
      (v) => v.id === selectedVariantId
    );
    const unitPriceDZD = Math.max(
      0,
      configuringItem.priceDZD +
        (variant?.priceDeltaDZD ?? 0) +
        selectedModifiers.reduce((s, m) => s + (m.priceDeltaDZD ?? 0), 0)
    );

    setCart((prev) => [
      ...prev,
      {
        tempId: crypto.randomUUID(),
        menuItemId: configuringItem.id,
        nameFr: configuringItem.nameFr,
        unitPriceDZD,
        quantity: 1,
        variantId: variant?.id ?? null,
        variantName: variant?.name ?? null,
        modifiers: selectedModifiers,
        notes: itemNote.trim(),
      },
    ]);
    setConfiguringItem(null);
  };

  const handleSubmitOrder = () => {
    if (cart.length === 0) return;
    setStatusBanner(null);

    startTransition(async () => {
      const res = await submitTableOrderFromMenuAction({
        qrToken,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          variantId: c.variantId,
          modifiers: c.modifiers,
          notes: c.notes || null,
        })),
      });

      if (res.success) {
        setCart([]);
        setStatusBanner({
          type: "success",
          text: res.message ?? "Commande envoyée directement en cuisine !",
        });
      } else {
        setStatusBanner({
          type: "error",
          text: res.error ?? "Impossible d'envoyer la commande.",
        });
      }
    });
  };

  const handleCallWaiter = () => {
    setStatusBanner(null);
    startTransition(async () => {
      const res = await callWaiterAction({ qrToken });
      setStatusBanner({
        type: res.success ? "success" : "error",
        text: res.message ?? res.error ?? "Serveur appelé.",
      });
    });
  };

  const handleRequestBill = () => {
    setStatusBanner(null);
    startTransition(async () => {
      const res = await requestBillAction({ qrToken });
      setStatusBanner({
        type: res.success ? "success" : "error",
        text: res.message ?? res.error ?? "Addition demandée.",
      });
    });
  };

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="min-h-screen bg-background text-foreground pb-36"
    >
      {/* Bannière fixe Table & Restaurant */}
      <div className="sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b border-border px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#D94E28] text-white">
              <Utensils className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D94E28]">
                {isAr ? `طاولة • ${tableName}` : `Table assignée • ${tableName}`}
              </p>
              <h1 className="text-lg font-extrabold text-foreground leading-tight">
                {restaurantName}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === "fr" ? "ar" : "fr"))}
              className="px-3 py-2 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-border text-xs font-semibold flex items-center gap-1.5 text-foreground active:scale-[0.98] transition-transform"
            >
              <Languages className="h-3.5 w-3.5 text-[#D94E28]" />
              {isAr ? "Français" : "العربية"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleCallWaiter}
              className="px-3 py-2 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-border text-xs font-semibold flex items-center gap-1.5 text-foreground active:scale-[0.98] transition-transform"
            >
              <Bell className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              {isAr ? "نداء النادل" : "Appeler un serveur"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleRequestBill}
              className="px-3 py-2 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-border text-xs font-semibold flex items-center gap-1.5 text-foreground active:scale-[0.98] transition-transform"
            >
              <Receipt className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {isAr ? "طلب الفاتورة" : "Demander l'addition"}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 space-y-5">
        {statusBanner && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              statusBanner.type === "success"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300"
            }`}
          >
            {statusBanner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {statusBanner.text}
          </div>
        )}

        {/* Catégories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategoryId(cat.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                activeCategory?.id === cat.id
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-slate-950"
                  : "bg-card text-muted-foreground border border-border"
              }`}
            >
              {isAr && cat.nameAr ? cat.nameAr : cat.nameFr}
            </button>
          ))}
        </div>

        {/* Grille des plats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(activeCategory?.items ?? []).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={!item.isAvailable}
              onClick={() => handleSelectItem(item)}
              className={`p-4 rounded-2xl border flex flex-col justify-between transition-transform active:scale-[0.98] ${
                isAr ? "text-right" : "text-left"
              } ${
                item.isAvailable
                  ? "bg-card border-border hover:border-zinc-400 dark:hover:border-zinc-600"
                  : "bg-muted/40 border-border opacity-50 cursor-not-allowed"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-sm text-foreground">
                    {isAr && item.nameAr ? item.nameAr : item.nameFr}
                  </p>
                  {!item.isAvailable && (
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-[10px] font-black text-white">
                      {isAr ? "نفد" : "Épuisé"}
                    </span>
                  )}
                </div>
                {item.allergens.length > 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    {isAr ? "مسببات الحساسية :" : "Allergènes :"}{" "}
                    {item.allergens.join(", ")}
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm font-bold text-[#D94E28] tabular-nums">
                  {item.priceDZD.toLocaleString("fr-DZ")} {isAr ? "د.ج" : "DA"}
                </span>
                {item.isAvailable && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <Plus className="h-3.5 w-3.5" /> {isAr ? "إضافة" : "Ajouter"}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Panier partagé fixe en bas */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border p-4 shadow-2xl">
          <div className="max-w-5xl mx-auto space-y-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {cart.map((line) => (
                <div
                  key={line.tempId}
                  className="px-3 py-1.5 rounded-xl bg-background border border-border flex items-center gap-2 shrink-0 text-xs"
                >
                  <span className="font-bold text-foreground">
                    {line.quantity}x {line.nameFr}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev
                          .map((c) =>
                            c.tempId === line.tempId
                              ? { ...c, quantity: c.quantity - 1 }
                              : c
                          )
                          .filter((c) => c.quantity > 0)
                      )
                    }
                    className="p-1 rounded bg-muted text-foreground"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev.filter((c) => c.tempId !== line.tempId)
                      )
                    }
                    className="p-1 rounded bg-rose-500/20 text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-muted-foreground font-semibold uppercase">
                  Total panier
                </p>
                <p className="text-lg font-extrabold text-foreground tabular-nums">
                  {totalDZD.toLocaleString("fr-DZ")} DA
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSubmitOrder}
                className="px-5 py-3 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-sm flex items-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Send className="h-4 w-4" />
                Commander direct en cuisine
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Variantes & Modificateurs */}
      {configuringItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-5 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D94E28]" />
              {configuringItem.nameFr}
            </h3>

            {configuringItem.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">
                  Format / Taille
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {configuringItem.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                        selectedVariantId === v.id
                          ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-slate-950 dark:border-white"
                          : "bg-background text-foreground border-border"
                      }`}
                    >
                      {v.name} (+{v.priceDeltaDZD} DA)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {configuringItem.modifierGroups.map((group) => (
              <div key={group.id} className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">
                  {group.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((opt) => {
                    const isSelected = selectedModifiers.some(
                      (m) => m.optionId === opt.id
                    );
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setSelectedModifiers((prev) =>
                            isSelected
                              ? prev.filter((m) => m.optionId !== opt.id)
                              : [
                                  ...prev,
                                  {
                                    optionId: opt.id,
                                    name: opt.name,
                                    priceDeltaDZD: opt.priceDeltaDZD,
                                  },
                                ]
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          isSelected
                            ? "bg-amber-500 text-slate-950 border-amber-400"
                            : "bg-background text-foreground border-border"
                        }`}
                      >
                        {opt.name} (+{opt.priceDeltaDZD} DA)
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <input
              type="text"
              placeholder="Précision pour la cuisine..."
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfiguringItem(null)}
                className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmConfig}
                className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold active:scale-[0.98] transition-transform"
              >
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
