"use client";

import React, { useState, useTransition } from "react";
import {
  X,
  Plus,
  Minus,
  Send,
  UtensilsCrossed,
  Receipt,
  Check,
  Sparkles,
  Loader2,
  MessageSquarePlus,
} from "lucide-react";
import {
  openTableOrder,
  addItemsToOrder,
  updateOrderItemStatus,
} from "@/modules/pos/actions";

export interface MenuItemDTO {
  id: string;
  nameFr: string;
  description?: string | null;
  priceDZD: number;
  isAvailable: boolean;
}

export interface MenuCategoryWithItems {
  id: string;
  nameFr: string;
  items: MenuItemDTO[];
}

export interface ActiveOrderItemDTO {
  id: string;
  menuItemId?: string;
  nameFr?: string;
  menuItem?: {
    nameFr: string;
  };
  quantity: number;
  unitPriceDZD: number;
  status: "QUEUED" | "COOKING" | "READY" | "SERVED";
  notes?: string | null;
}

export interface ActiveOrderPaymentDTO {
  id: string;
  amountDZD: number;
  method: "CASH" | "EDAHABIA_CIB" | "OTHER";
  reference?: string | null;
}

export interface ActiveOrderData {
  id: string;
  status:
    | "OPEN"
    | "IN_PREPARATION"
    | "SERVED"
    | "BILL_PRINTED"
    | "PAID"
    | "CANCELLED";
  totalAmountDZD: number;
  createdAt?: string | Date;
  items: ActiveOrderItemDTO[];
  payments?: ActiveOrderPaymentDTO[];
}

export interface FloorPlanTableRef {
  id: string;
  name: string;
  minCovers?: number;
  maxCovers?: number;
  activeOrder?: ActiveOrderData | null;
  currentOrder?: ActiveOrderData | null;
  orders?: ActiveOrderData[];
}

interface DraftCartItem {
  tempId: string;
  menuItemId: string;
  nameFr: string;
  unitPriceDZD: number;
  quantity: number;
  notes: string;
}

export interface QuickOrderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantId: string;
  table?: FloorPlanTableRef | null;
  tableId?: string;
  tableName?: string;
  activeOrder?: ActiveOrderData | null;
  menuCategories?: MenuCategoryWithItems[];
  onOpenPayment?: (order: ActiveOrderData) => void;
  onOrderUpdated?: () => void;
}

const QUICK_NOTES = [
  "Sans oignons",
  "Bien cuit",
  "Saignant",
  "Sans sauce",
  "Épicé (Harissa)",
  "Servir en entrée",
];

export function QuickOrderDrawer({
  isOpen,
  onClose,
  restaurantId,
  table,
  tableId,
  tableName,
  activeOrder,
  menuCategories = [],
  onOpenPayment,
  onOrderUpdated,
}: QuickOrderDrawerProps) {
  const resolvedTableId = table?.id || tableId || "";
  const resolvedTableName = table?.name || tableName || "Table";
  const resolvedOrder =
    activeOrder ||
    table?.activeOrder ||
    table?.currentOrder ||
    table?.orders?.[0] ||
    null;

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    menuCategories[0]?.id || ""
  );
  const [cart, setCart] = useState<DraftCartItem[]>([]);
  const [editingNoteTempId, setEditingNoteTempId] = useState<string | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen) return null;

  const currentCategory =
    menuCategories.find((c) => c.id === selectedCategoryId) ||
    menuCategories[0];

  const handleAddDish = (dish: MenuItemDTO) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.menuItemId === dish.id && item.notes === ""
      );
      if (existingIndex > -1) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          tempId: `${dish.id}-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          menuItemId: dish.id,
          nameFr: dish.nameFr,
          unitPriceDZD: dish.priceDZD,
          quantity: 1,
          notes: "",
        },
      ];
    });
  };

  const handleQuantityChange = (tempId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.tempId === tempId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleNoteChange = (tempId: string, notes: string) => {
    setCart((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, notes } : item))
    );
  };

  const appendQuickNote = (tempId: string, tag: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const current = item.notes ? `${item.notes}, ${tag}` : tag;
        return { ...item, notes: current };
      })
    );
  };

  const draftTotalDZD = cart.reduce(
    (sum, i) => sum + i.unitPriceDZD * i.quantity,
    0
  );

  const handleSendToKitchen = () => {
    if (cart.length === 0) return;
    setErrorMsg(null);

    startTransition(async () => {
      let targetOrderId = resolvedOrder?.id;

      if (!targetOrderId && resolvedTableId) {
        const openRes = await openTableOrder(resolvedTableId, restaurantId);
        if (!openRes.success || !openRes.data?.orderId) {
          setErrorMsg(
            openRes.error || "Impossible d'ouvrir la commande pour cette table."
          );
          return;
        }
        targetOrderId = openRes.data.orderId;
      }

      if (!targetOrderId) {
        setErrorMsg("Aucune commande active associée à cette table.");
        return;
      }

      const res = await addItemsToOrder(
        targetOrderId,
        cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          notes: c.notes,
        }))
      );

      if (res.success) {
        setCart([]);
        onOrderUpdated?.();
      } else {
        setErrorMsg(res.error || "Erreur lors de l'envoi en cuisine.");
      }
    });
  };

  const handleMarkItemServed = (itemId: string) => {
    startTransition(async () => {
      const res = await updateOrderItemStatus(itemId, "SERVED");
      if (res.success) {
        onOrderUpdated?.();
      }
    });
  };

  const orderItems = resolvedOrder?.items || [];
  const currentTotalDZD = resolvedOrder?.totalAmountDZD || 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-4xl bg-[var(--card)] text-[var(--foreground)] h-full flex flex-col md:flex-row shadow-2xl overflow-hidden animate-in slide-in-from-right">
        {/* Colonne Gauche : Sélection Tactile des Plats */}
        <div className="flex-1 flex flex-col border-b md:border-b-0 md:border-r border-[var(--border)] overflow-hidden">
          <div className="p-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--input-bg)]">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#D94E28] text-foreground">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-base">
                  Prise de Commande • {resolvedTableName}
                </h2>
                <p className="text-[11px] text-[var(--muted-foreground)]">
                  Appuyez sur un plat pour l&apos;ajouter au bon de commande
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-[var(--border)] hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Onglets Catégories */}
          {menuCategories.length > 0 && (
            <div className="flex items-center gap-2 p-3 overflow-x-auto border-b border-[var(--border)] shrink-0">
              {menuCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                    currentCategory?.id === cat.id
                      ? "bg-[#D94E28] text-foreground shadow-xs"
                      : "bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {cat.nameFr}
                </button>
              ))}
            </div>
          )}

          {/* Grille des Plats */}
          <div className="flex-1 p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
            {currentCategory?.items.map((dish) => (
              <button
                key={dish.id}
                type="button"
                disabled={!dish.isAvailable}
                onClick={() => handleAddDish(dish)}
                className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between min-h-[110px] ${
                  dish.isAvailable
                    ? "bg-[var(--input-bg)] border-[var(--border)] hover:border-[#D94E28] active:scale-95"
                    : "opacity-40 cursor-not-allowed bg-zinc-200 dark:bg-zinc-800 border-[var(--border)]"
                }`}
              >
                <div>
                  <span className="font-extrabold text-xs sm:text-sm line-clamp-2 block">
                    {dish.nameFr}
                  </span>
                  {!dish.isAvailable && (
                    <span className="text-[10px] font-bold text-rose-500 uppercase mt-1 block">
                      Épuisé
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="font-mono font-black text-sm text-[#D94E28]">
                    {dish.priceDZD.toLocaleString("fr-FR")} DA
                  </span>
                  <span className="h-6 w-6 rounded-lg bg-[#D94E28]/10 text-[#D94E28] flex items-center justify-center">
                    <Plus className="h-4 w-4" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Colonne Droite : Panier à envoyer + Plats déjà commandés */}
        <div className="w-full md:w-96 flex flex-col h-full bg-[var(--card)]">
          <div className="p-4 border-b border-[var(--border)]">
            <h3 className="font-extrabold text-sm uppercase tracking-wider text-[var(--muted-foreground)]">
              Bon de Commande ({resolvedTableName})
            </h3>
          </div>

          {errorMsg && (
            <div className="m-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {/* Section 1 : Nouveaux articles à envoyer en cuisine */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#D94E28] uppercase tracking-wider">
                  Nouveaux articles ({cart.length})
                </span>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-[11px] text-rose-500 hover:underline font-semibold"
                  >
                    Vider
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="p-4 rounded-2xl border border-dashed border-[var(--border)] text-center text-xs text-[var(--muted-foreground)]">
                  Sélectionnez des plats à gauche pour les ajouter à l&apos;envoi
                  cuisine.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cart.map((item) => (
                    <div
                      key={item.tempId}
                      className="p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs flex-1">
                          {item.nameFr}
                        </span>
                        <span className="font-mono font-extrabold text-xs">
                          {(item.unitPriceDZD * item.quantity).toLocaleString(
                            "fr-FR"
                          )}{" "}
                          DA
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(item.tempId, -1)
                            }
                            className="h-7 w-7 rounded-lg border border-[var(--border)] bg-[var(--card)] flex items-center justify-center hover:border-[#D94E28]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center font-mono font-extrabold text-xs">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(item.tempId, 1)}
                            className="h-7 w-7 rounded-lg border border-[var(--border)] bg-[var(--card)] flex items-center justify-center hover:border-[#D94E28]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setEditingNoteTempId(
                              editingNoteTempId === item.tempId
                                ? null
                                : item.tempId
                            )
                          }
                          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          <span>
                            {item.notes ? "Modifier note" : "+ Note / Cuisson"}
                          </span>
                        </button>
                      </div>

                      {item.notes && (
                        <p className="text-[11px] italic text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                          Note : {item.notes}
                        </p>
                      )}

                      {editingNoteTempId === item.tempId && (
                        <div className="pt-2 space-y-2 border-t border-[var(--border)]">
                          <input
                            type="text"
                            value={item.notes}
                            onChange={(e) =>
                              handleNoteChange(item.tempId, e.target.value)
                            }
                            placeholder="Précision cuisine (ex: Sans sel)..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs"
                          />
                          <div className="flex flex-wrap gap-1">
                            {QUICK_NOTES.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  appendQuickNote(item.tempId, tag)
                                }
                                className="px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--border)] text-[10px] font-semibold hover:border-[#D94E28]"
                              >
                                + {tag}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2 : Plats déjà envoyés en cuisine */}
            {orderItems.length > 0 && (
              <div className="space-y-2.5 pt-4 border-t border-[var(--border)]">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted-foreground)] block">
                  En cours sur la table ({orderItems.length})
                </span>

                {orderItems.map((sentItem) => {
                  const dishName =
                    sentItem.nameFr ||
                    sentItem.menuItem?.nameFr ||
                    "Article commandé";
                  return (
                    <div
                      key={sentItem.id}
                      className="p-3 rounded-2xl border border-[var(--border)] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold">
                          {sentItem.quantity}x {dishName}
                        </div>
                        {sentItem.notes && (
                          <p className="text-[10px] text-amber-500">
                            {sentItem.notes}
                          </p>
                        )}
                        <span className="text-[10px] font-bold uppercase text-[var(--muted-foreground)]">
                          Statut : {sentItem.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">
                          {(
                            sentItem.unitPriceDZD * sentItem.quantity
                          ).toLocaleString("fr-FR")}{" "}
                          DA
                        </span>

                        {sentItem.status === "READY" && (
                          <button
                            type="button"
                            onClick={() => handleMarkItemServed(sentItem.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold flex items-center gap-1"
                          >
                            <Sparkles className="h-3 w-3" />
                            Servir
                          </button>
                        )}
                        {sentItem.status === "SERVED" && (
                          <span className="p-1 rounded-lg bg-emerald-500/10 text-emerald-500">
                            <Check className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pied du Tiroir : Totaux & Boutons d'action */}
          <div className="p-4 border-t border-[var(--border)] bg-[var(--input-bg)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--muted-foreground)] font-semibold">
                Total déjà commandé :
              </span>
              <span className="font-mono font-bold">
                {currentTotalDZD.toLocaleString("fr-FR")} DA
              </span>
            </div>

            {draftTotalDZD > 0 && (
              <div className="flex items-center justify-between text-sm font-extrabold text-[#D94E28]">
                <span>Nouvel envoi cuisine :</span>
                <span className="font-mono">
                  +{draftTotalDZD.toLocaleString("fr-FR")} DA
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={cart.length === 0 || isPending}
                onClick={handleSendToKitchen}
                className="w-full py-3 px-4 rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] disabled:opacity-40 text-foreground font-extrabold text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Transmission KDS...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>
                      Envoyer en Cuisine (
                      {draftTotalDZD.toLocaleString("fr-FR")} DA)
                    </span>
                  </>
                )}
              </button>

              {resolvedOrder &&
                currentTotalDZD > 0 &&
                onOpenPayment && (
                  <button
                    type="button"
                    onClick={() => onOpenPayment(resolvedOrder)}
                    className="w-full py-2.5 px-4 rounded-2xl bg-card text-foreground dark:bg-white dark:text-zinc-900 font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Receipt className="h-4 w-4" />
                    <span>
                      Passer à l&apos;Encaissement / Split Bill (
                      {currentTotalDZD.toLocaleString("fr-FR")} DA)
                    </span>
                  </button>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
