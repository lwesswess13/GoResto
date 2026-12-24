"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OrderType, PaymentMethod, TableOrderStatus } from "@prisma/client";
import {
  ShoppingBag,
  Utensils,
  Truck,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  QrCode,
  Award,
  Wifi,
  WifiOff,
  RefreshCw,
  Send,
  AlertCircle,
  Printer,
  PauseCircle,
  PlayCircle,
  Clock,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  RotateCcw,
} from "lucide-react";
import { printThermalReceipt80mm } from "@/lib/thermal-receipt";
import { PaymentMethodModal } from "./PaymentMethodModal";
import { PinQuickSwitchModal } from "./PinQuickSwitchModal";
import {
  createPosOrder,
  registerOrderPayment,
  transitionOrderStatus,
  confirmTakeawayPickup,
  markTakeawayNoShow,
  repeatTableOrder,
} from "@/modules/pos/actions";
import { toggleTakeawayPause } from "@/modules/pro/settings-actions";
import { computeOrderTotals } from "@/modules/pos/calculations";
import { SelectedModifier } from "@/modules/pos/schemas";
import {
  enqueueOfflineMutation,
  getPendingOfflineMutations,
  OfflineMutation,
  removeOfflineMutation,
} from "@/lib/offline-queue";

export interface PosVariantDTO {
  id: string;
  name: string;
  priceDeltaDZD: number;
  isDefault: boolean;
}

export interface PosModifierOptionDTO {
  id: string;
  name: string;
  priceDeltaDZD: number;
}

export interface PosModifierGroupDTO {
  id: string;
  name: string;
  isRequired: boolean;
  maxSelect: number;
  options: PosModifierOptionDTO[];
}

export interface PosMenuItemDTO {
  id: string;
  nameFr: string;
  nameAr?: string | null;
  priceDZD: number;
  isAvailable: boolean;
  allergens: string[];
  variants: PosVariantDTO[];
  modifierGroups: PosModifierGroupDTO[];
}

export interface PosCategoryDTO {
  id: string;
  nameFr: string;
  nameAr?: string | null;
  items: PosMenuItemDTO[];
}

export interface PosTableDTO {
  id: string;
  name: string;
  maxCovers: number;
  liveStatus: string;
}

interface CartLine {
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

export interface PosActiveOrderDTO {
  id: string;
  orderType: OrderType;
  status: TableOrderStatus;
  tableName: string | null;
  customerName: string | null;
  customerPhone: string | null;
  pickupCode: string | null;
  pickupTime: string | null;
  totalAmountDZD: number;
  createdAt: string;
  itemsSummary: string;
}

export interface PosTerminalClientProps {
  restaurantId: string;
  restaurantName: string;
  hasClickAndCollect?: boolean;
  initialIsTakeawayPaused?: boolean;
  requirePaymentType?: boolean;
  categories: PosCategoryDTO[];
  tables: PosTableDTO[];
  initialActiveOrders?: PosActiveOrderDTO[];
}

export function PosTerminalClient({
  restaurantId,
  restaurantName,
  hasClickAndCollect = false,
  initialIsTakeawayPaused = false,
  requirePaymentType = false,
  categories,
  tables,
  initialActiveOrders = [],
}: PosTerminalClientProps) {
  const router = useRouter();
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState<{
    order: PosActiveOrderDTO;
    mode: "PAY" | "PICKUP";
  } | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [activeServer, setActiveServer] = useState<{
    id: string;
    name: string;
    role: string;
  } | null>(null);
  const [cashReceivedDZD, setCashReceivedDZD] = useState<number | null>(null);
  const [isTakeawayPaused, setIsTakeawayPaused] = useState(
    initialIsTakeawayPaused
  );
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [showOrdersPanel, setShowOrdersPanel] = useState(false);
  const [ordersFilter, setOrdersFilter] = useState<
    "ALL" | "DINE_IN" | "TAKEAWAY"
  >("ALL");
  const [confirmNoShowOrderId, setConfirmNoShowOrderId] = useState<
    string | null
  >(null);
  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");
  const [selectedTableId, setSelectedTableId] = useState<string>(
    tables[0]?.id ?? ""
  );
  const [deliveryPhone, setDeliveryPhone] = useState<string>("");
  const [deliveryAddress, setDeliveryAddress] = useState<string>("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountDZD, setDiscountDZD] = useState<number>(0);
  const [tipDZD, setTipDZD] = useState<number>(0);
  const [taxRateBps] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [configuringItem, setConfiguringItem] =
    useState<PosMenuItemDTO | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null
  );
  const [selectedModifiers, setSelectedModifiers] = useState<
    SelectedModifier[]
  >([]);
  const [itemNote, setItemNote] = useState<string>("");

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingQueue, setPendingQueue] = useState<OfflineMutation[]>([]);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const refreshPendingQueue = useCallback(async () => {
    const items = await getPendingOfflineMutations(restaurantId);
    setPendingQueue(items);
  }, [restaurantId]);

  const flushOfflineQueue = useCallback(async () => {
    const queued = await getPendingOfflineMutations(restaurantId);
    if (queued.length === 0) return;

    for (const mut of queued) {
      try {
        if (mut.type === "SUBMIT_ORDER") {
          const payload = mut.payload as Parameters<typeof createPosOrder>[0];
          const res = await createPosOrder(payload);
          if (res.success) {
            await removeOfflineMutation(mut.clientMutationId);
          }
        }
      } catch {
        break;
      }
    }
    await refreshPendingQueue();
    router.refresh();
  }, [restaurantId, refreshPendingQueue, router]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
        void refreshPendingQueue();
      }
    });

    const handleOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushOfflineQueue, refreshPendingQueue]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === activeCategoryId) ?? categories[0],
    [categories, activeCategoryId]
  );

  const linesTotalDZD = useMemo(
    () =>
      cart.reduce((sum, line) => sum + line.unitPriceDZD * line.quantity, 0),
    [cart]
  );

  const totals = useMemo(
    () =>
      computeOrderTotals({
        linesTotalDZD,
        discountDZD,
        taxRateBps,
        tipDZD,
      }),
    [linesTotalDZD, discountDZD, taxRateBps, tipDZD]
  );

  const handleOpenItemConfig = (item: PosMenuItemDTO) => {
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
    const defaultVariant =
      item.variants.find((v) => v.isDefault) ?? item.variants[0] ?? null;
    setConfiguringItem(item);
    setSelectedVariantId(defaultVariant?.id ?? null);
    setSelectedModifiers([]);
    setItemNote("");
  };

  const handleConfirmItemConfig = () => {
    if (!configuringItem) return;
    const variant = configuringItem.variants.find(
      (v) => v.id === selectedVariantId
    );
    const variantDelta = variant?.priceDeltaDZD ?? 0;
    const modDelta = selectedModifiers.reduce(
      (sum, m) => sum + (m.priceDeltaDZD ?? 0),
      0
    );
    const unitPriceDZD = Math.max(
      0,
      configuringItem.priceDZD + variantDelta + modDelta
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

  const handleSubmitAndPay = (payImmediately: boolean) => {
    if (cart.length === 0) {
      setFeedback({ type: "error", text: "Le panier est vide." });
      return;
    }

    const clientMutationId = crypto.randomUUID();
    const orderPayload = {
      restaurantId,
      orderType,
      tableId: orderType === "DINE_IN" && selectedTableId ? selectedTableId : null,
      deliveryAddress: orderType === "DELIVERY" ? deliveryAddress : null,
      deliveryPhone: orderType === "DELIVERY" ? deliveryPhone : null,
      discountDZD,
      taxRateBps,
      clientMutationId,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        quantity: c.quantity,
        variantId: c.variantId,
        modifiers: c.modifiers,
        notes: c.notes || null,
      })),
    };

    startTransition(async () => {
      if (!isOnline) {
        await enqueueOfflineMutation({
          clientMutationId,
          restaurantId,
          type: "SUBMIT_ORDER",
          payload: orderPayload,
          createdAt: Date.now(),
        });
        await refreshPendingQueue();
        setCart([]);
        setDiscountDZD(0);
        setTipDZD(0);
        setFeedback({
          type: "success",
          text: "Mode hors-ligne : commande sauvegardée en IndexedDB et prête pour synchronisation.",
        });
        return;
      }

      try {
        const res = await createPosOrder(orderPayload);
        if (!res.success || !res.data) {
          setFeedback({
            type: "error",
            text: res.error ?? "Échec d'envoi de la commande.",
          });
          return;
        }

        if (payImmediately) {
          const payRes = await registerOrderPayment(
            res.data.orderId,
            totals.totalAmountDZD,
            paymentMethod,
            { tipDZD, clientMutationId: `pay-${clientMutationId}` }
          );
          if (!payRes.success) {
            setFeedback({
              type: "error",
              text: payRes.error ?? "Commande créée mais paiement échoué.",
            });
            return;
          }
        }

        setCart([]);
        setDiscountDZD(0);
        setTipDZD(0);
        setFeedback({
          type: "success",
          text: payImmediately
            ? `Commande encaissée (${totals.totalAmountDZD.toLocaleString("fr-DZ")} DA).`
            : "Commande envoyée en cuisine (KDS).",
        });
        router.refresh();
      } catch {
        await enqueueOfflineMutation({
          clientMutationId,
          restaurantId,
          type: "SUBMIT_ORDER",
          payload: orderPayload,
          createdAt: Date.now(),
        });
        await refreshPendingQueue();
        setCart([]);
        setFeedback({
          type: "success",
          text: "Réseau instable : commande placée en file d'attente locale.",
        });
      }
    });
  };

  return (
    <div className="min-h-[84vh] rounded-2xl bg-background text-foreground border border-border p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Menu & Categories */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="text-xl font-black tracking-tight">
              Terminal Caisse POS — {restaurantName}
            </h1>
            <p className="text-xs text-muted-foreground">
              Mode tactile haute vélocité avec résilience hors-ligne IndexedDB
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPinModal(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card hover:bg-muted border border-border text-xs font-semibold text-foreground cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>{activeServer ? activeServer.name : "PIN Serveur"}</span>
            </button>
            {hasClickAndCollect && (
              <button
                type="button"
                disabled={isTogglingPause}
                onClick={async () => {
                  setIsTogglingPause(true);
                  const res = await toggleTakeawayPause(restaurantId);
                  if (res.success && typeof res.isTakeawayPaused === "boolean") {
                    setIsTakeawayPaused(res.isTakeawayPaused);
                  }
                  setIsTogglingPause(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 ${
                  isTakeawayPaused
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25"
                    : "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40 hover:bg-[#F59E0B]/25"
                }`}
              >
                {isTakeawayPaused ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5" />
                    Reprendre À emporter
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" />
                    Pause À emporter
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowOrdersPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                showOrdersPanel
                  ? "bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-foreground border-transparent"
                  : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Commandes ({initialActiveOrders.length})
            </button>
            {pendingQueue.length > 0 && (
              <button
                type="button"
                onClick={() => void flushOfflineQueue()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {pendingQueue.length} en attente sync
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                isOnline
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
              }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> En ligne
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Hors-ligne (IndexedDB)
                </>
              )}
            </span>
          </div>
        </div>

        {showOrdersPanel && (
          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#F59E0B]" />
                Commandes en cours
              </h2>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { key: "ALL", label: "Toutes" },
                    { key: "DINE_IN", label: "Sur place" },
                    { key: "TAKEAWAY", label: "À emporter" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setOrdersFilter(tab.key)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      ordersFilter === tab.key
                        ? "bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-foreground"
                        : "bg-muted text-muted-foreground hover:bg-zinc-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {initialActiveOrders.filter(
              (o) => ordersFilter === "ALL" || o.orderType === ordersFilter
            ).length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                Aucune commande active pour ce filtre.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {initialActiveOrders
                  .filter(
                    (o) =>
                      ordersFilter === "ALL" || o.orderType === ordersFilter
                  )
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className={`rounded-xl border p-3 space-y-2 ${
                        ord.orderType === "TAKEAWAY"
                          ? "border-[#F59E0B]/40 bg-background"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.orderType === "TAKEAWAY" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-[11px] font-bold text-foreground">
                              <ShoppingBag className="h-3 w-3" />
                              À EMPORTER
                              {ord.pickupCode
                                ? ` · #${ord.pickupCode.replace(/^#/, "")}`
                                : ""}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-muted text-[11px] font-bold text-foreground">
                              {ord.tableName ?? "Sur place"}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              ord.status === "READY_FOR_PICKUP"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {ord.status === "READY_FOR_PICKUP"
                              ? "Prête au comptoir"
                              : ord.status}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#F59E0B]">
                          {ord.totalAmountDZD.toLocaleString("fr-DZ")} DA
                        </span>
                      </div>

                      {ord.orderType === "TAKEAWAY" && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {ord.customerName && (
                            <span className="font-bold text-foreground">
                              {ord.customerName}
                            </span>
                          )}
                          {ord.customerPhone && (
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {ord.customerPhone}
                            </span>
                          )}
                          {ord.pickupTime && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 font-mono">
                              <Clock className="h-3 w-3" />
                              {new Date(ord.pickupTime).toLocaleTimeString(
                                "fr-FR",
                                { hour: "2-digit", minute: "2-digit" }
                              )}
                            </span>
                          )}
                        </div>
                      )}

                      {ord.itemsSummary && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          {ord.itemsSummary}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {ord.orderType === "TAKEAWAY" &&
                          ord.status !== "READY_FOR_PICKUP" && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                startTransition(async () => {
                                  await transitionOrderStatus(
                                    ord.id,
                                    "READY_FOR_PICKUP"
                                  );
                                  router.refresh();
                                });
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#F59E0B]/20 hover:bg-[#F59E0B]/30 border border-[#F59E0B]/40 text-[#F59E0B] text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Prête au comptoir
                            </button>
                          )}
                        {ord.orderType === "TAKEAWAY" &&
                        ord.status === "READY_FOR_PICKUP" ? (
                          <>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                if (requirePaymentType) {
                                  setPendingPaymentOrder({
                                    order: ord,
                                    mode: "PICKUP",
                                  });
                                  return;
                                }
                                startTransition(async () => {
                                  const res = await confirmTakeawayPickup(
                                    ord.id,
                                    undefined,
                                    "CASH"
                                  );
                                  if (res.success) {
                                    setFeedback({
                                      type: "success",
                                      text:
                                        res.message ??
                                        "Commande remise au client.",
                                    });
                                  } else {
                                    setFeedback({
                                      type: "error",
                                      text:
                                        res.error ?? "Erreur lors du retrait.",
                                    });
                                  }
                                  router.refresh();
                                });
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Remise (Code OK)
                            </button>
                            {confirmNoShowOrderId === ord.id ? (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => {
                                  startTransition(async () => {
                                    const res = await markTakeawayNoShow(
                                      ord.id
                                    );
                                    setConfirmNoShowOrderId(null);
                                    if (res.success) {
                                      setFeedback({
                                        type: "success",
                                        text:
                                          res.message ??
                                          "Commande marquée No-Show.",
                                      });
                                    } else {
                                      setFeedback({
                                        type: "error",
                                        text:
                                          res.error ??
                                          "Erreur lors du marquage No-Show.",
                                      });
                                    }
                                    router.refresh();
                                  });
                                }}
                                className="py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold"
                              >
                                Confirmer No-Show ?
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => setConfirmNoShowOrderId(ord.id)}
                                className="py-1.5 px-2.5 rounded-lg bg-muted hover:bg-rose-950/60 border border-border hover:border-rose-500/40 text-muted-foreground hover:text-rose-300 text-[11px] font-bold"
                              >
                                No-Show
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              if (requirePaymentType) {
                                setPendingPaymentOrder({
                                  order: ord,
                                  mode: "PAY",
                                });
                                return;
                              }
                              startTransition(async () => {
                                await registerOrderPayment(
                                  ord.id,
                                  ord.totalAmountDZD,
                                  "CASH"
                                );
                                router.refresh();
                              });
                            }}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            Encaisser
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Order Type Selector */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { type: "DINE_IN", label: "Sur place", icon: Utensils },
              { type: "TAKEAWAY", label: "À emporter", icon: ShoppingBag },
              { type: "DELIVERY", label: "Livraison", icon: Truck },
            ] as const
          ).map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => setOrderType(type)}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                orderType === type
                  ? "bg-rose-600 border-rose-500 text-white shadow-md"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {orderType === "DINE_IN" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 flex items-center gap-2 overflow-x-auto pb-1">
              {tables.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTableId(t.id)}
                  className={`min-h-[48px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer ${
                    selectedTableId === t.id
                      ? "bg-white text-slate-950 border-white"
                      : "bg-card text-muted-foreground border-border"
                  }`}
                >
                  {t.name} ({t.maxCovers}p)
                </button>
              ))}
            </div>
            {selectedTableId && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await repeatTableOrder(
                      restaurantId,
                      selectedTableId
                    );
                    setFeedback({
                      type: res.success ? "success" : "error",
                      text:
                        (res.success ? res.message : res.error) ??
                        "Action terminée.",
                    });
                    router.refresh();
                  });
                }}
                className="min-h-[48px] shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#F59E0B] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Répéter la commande</span>
              </button>
            )}
          </div>
        )}

        {orderType === "DELIVERY" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Téléphone client (05/06/07...)"
              value={deliveryPhone}
              onChange={(e) => setDeliveryPhone(e.target.value)}
              className="px-3 py-2 rounded-xl bg-card border border-border text-xs text-foreground"
            />
            <input
              type="text"
              placeholder="Adresse de livraison"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="px-3 py-2 rounded-xl bg-card border border-border text-xs text-foreground"
            />
          </div>
        )}

        {/* Grille 1-Tap Catégories avec code couleur distinct */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {categories.map((cat, idx) => {
            const palette = [
              "border-amber-500/40 bg-amber-500/10 text-amber-300",
              "border-rose-500/40 bg-rose-500/10 text-rose-300",
              "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
              "border-sky-500/40 bg-sky-500/10 text-sky-300",
            ];
            const isSelected = activeCategory?.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={`min-h-[52px] px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer truncate ${
                  isSelected
                    ? "bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-foreground border-transparent shadow-md"
                    : palette[idx % palette.length]
                }`}
              >
                {cat.nameFr}
              </button>
            );
          })}
        </div>

        {/* Menu Items Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 overflow-y-auto pr-1">
          {(activeCategory?.items ?? []).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={!item.isAvailable}
              onClick={() => handleOpenItemConfig(item)}
              className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between min-h-[110px] transition-transform active:scale-[0.97] ${
                item.isAvailable
                  ? "bg-card border-border hover:border-slate-600"
                  : "bg-card border-slate-900 opacity-40 cursor-not-allowed"
              }`}
            >
              <div>
                <p className="font-bold text-sm text-foreground line-clamp-2">
                  {item.nameFr}
                </p>
                {item.allergens.length > 0 && (
                  <p className="text-[10px] text-amber-400 mt-1">
                    Allergènes : {item.allergens.join(", ")}
                  </p>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm font-bold text-emerald-400">
                  {item.priceDZD.toLocaleString("fr-DZ")} DA
                </span>
                {(item.variants.length > 0 ||
                  item.modifierGroups.length > 0) && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                    Options
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Cart & Checkout */}
      <div className="lg:col-span-4 rounded-2xl bg-card border border-border p-4 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="font-bold text-base">Ticket en cours</h2>
            <span className="text-xs font-bold text-muted-foreground">
              {cart.reduce((s, c) => s + c.quantity, 0)} article(s)
            </span>
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
              }`}
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {feedback.text}
            </div>
          )}

          <div className="space-y-2 max-h-[280px] overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                Sélectionnez des plats à gauche pour composer le ticket.
              </p>
            ) : (
              cart.map((line) => (
                <div
                  key={line.tempId}
                  className="p-2.5 rounded-xl bg-background border border-border flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">
                      {line.nameFr}
                      {line.variantName ? ` (${line.variantName})` : ""}
                    </p>
                    {line.modifiers.length > 0 && (
                      <p className="text-[10px] text-muted-foreground truncate">
                        + {line.modifiers.map((m) => m.name).join(", ")}
                      </p>
                    )}
                    <p className="text-xs font-bold text-emerald-400 mt-0.5">
                      {(line.unitPriceDZD * line.quantity).toLocaleString(
                        "fr-DZ"
                      )}{" "}
                      DA
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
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
                      className="p-1.5 rounded-lg bg-muted hover:bg-zinc-200 dark:hover:bg-slate-700"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="text-xs font-bold w-5 text-center">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev.map((c) =>
                            c.tempId === line.tempId
                              ? { ...c, quantity: c.quantity + 1 }
                              : c
                          )
                        )
                      }
                      className="p-1.5 rounded-lg bg-muted hover:bg-zinc-200 dark:hover:bg-slate-700"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev.filter((c) => c.tempId !== line.tempId)
                        )
                      }
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Totals & Payment */}
        <div className="space-y-3 border-t border-border pt-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Remise (DA)
              </label>
              <input
                type="number"
                min={0}
                value={discountDZD}
                onChange={(e) =>
                  setDiscountDZD(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">
                Pourboire (DA)
              </label>
              <input
                type="number"
                min={0}
                value={tipDZD}
                onChange={(e) =>
                  setTipDZD(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs font-bold"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Sous-total</span>
              <span>{totals.subtotalDZD.toLocaleString("fr-DZ")} DA</span>
            </div>
            {totals.discountDZD > 0 && (
              <div className="flex justify-between text-amber-400">
                <span>Remise</span>
                <span>-{totals.discountDZD.toLocaleString("fr-DZ")} DA</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-foreground pt-1 border-t border-border">
              <span>Total à payer</span>
              <span className="text-emerald-400">
                {totals.totalAmountDZD.toLocaleString("fr-DZ")} DA
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { method: "CASH", label: "Espèces", icon: Banknote },
                { method: "EDAHABIA_CIB", label: "CIB", icon: CreditCard },
                { method: "QR_CODE", label: "QR", icon: QrCode },
                { method: "LOYALTY_POINTS", label: "Points", icon: Award },
              ] as const
            ).map(({ method, label, icon: Icon }) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`min-h-[48px] py-2 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-1 border cursor-pointer ${
                  paymentMethod === method
                    ? "bg-white text-slate-950 border-white"
                    : "bg-background text-muted-foreground border-border"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Quick-Pay Billets Algériens */}
          {paymentMethod === "CASH" && totals.totalAmountDZD > 0 && (
            <div className="rounded-xl border border-border bg-background p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <span>Quick-Pay Billets (DA)</span>
                {cashReceivedDZD !== null && (
                  <button
                    type="button"
                    onClick={() => setCashReceivedDZD(null)}
                    className="text-rose-400 hover:underline"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[500, 1000, 2000, 5000].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setCashReceivedDZD(bill)}
                    className={`min-h-[44px] rounded-lg border text-xs font-bold font-mono cursor-pointer ${
                      cashReceivedDZD === bill
                        ? "bg-[#F59E0B] text-slate-950 border-[#F59E0B]"
                        : "bg-card text-foreground border-border hover:border-[#F59E0B]/50"
                    }`}
                  >
                    {bill.toLocaleString("fr-DZ")}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCashReceivedDZD(totals.totalAmountDZD)}
                  className={`min-h-[44px] rounded-lg border text-[10px] font-bold cursor-pointer ${
                    cashReceivedDZD === totals.totalAmountDZD
                      ? "bg-emerald-500 text-slate-950 border-emerald-500"
                      : "bg-card text-emerald-400 border-border hover:border-emerald-500/50"
                  }`}
                >
                  Exact
                </button>
              </div>
              {cashReceivedDZD !== null && (
                <div className="flex items-center justify-between rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2">
                  <span className="text-xs font-bold text-amber-200">
                    Monnaie à rendre :
                  </span>
                  <span className="text-xl font-bold font-mono text-[#F59E0B]">
                    {Math.max(
                      0,
                      cashReceivedDZD - totals.totalAmountDZD
                    ).toLocaleString("fr-DZ")}{" "}
                    DA
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => {
                const tableName =
                  orderType === "DINE_IN"
                    ? tables.find((t) => t.id === selectedTableId)?.name ?? null
                    : null;
                const orderTypeLabel =
                  orderType === "DINE_IN"
                    ? "Sur place"
                    : orderType === "TAKEAWAY"
                    ? "À emporter"
                    : "Livraison";
                const paymentMethodLabel =
                  paymentMethod === "CASH"
                    ? "Espèces"
                    : paymentMethod === "EDAHABIA_CIB"
                    ? "CIB / Edahabia"
                    : paymentMethod === "QR_CODE"
                    ? "QR Code"
                    : "Points Fidélité";

                printThermalReceipt80mm({
                  restaurantName,
                  orderTypeLabel,
                  tableName,
                  paymentMethodLabel,
                  lines: cart.map((c) => ({
                    name: c.nameFr,
                    variantName: c.variantName,
                    modifiersLabel: c.modifiers.map((m) => m.name).join(", "),
                    quantity: c.quantity,
                    unitPriceDZD: c.unitPriceDZD,
                  })),
                  subtotalDZD: totals.subtotalDZD,
                  discountDZD: totals.discountDZD,
                  taxAmountDZD: totals.taxAmountDZD,
                  tipDZD: totals.tipDZD,
                  totalAmountDZD: totals.totalAmountDZD,
                });
              }}
              title="Imprimer le ticket thermique 80mm"
              className="py-3 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-slate-700 text-foreground font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Printer className="h-4 w-4" />
              Ticket
            </button>
            <button
              type="button"
              disabled={isPending || cart.length === 0}
              onClick={() => handleSubmitAndPay(false)}
              className="py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              KDS
            </button>
            <button
              type="button"
              disabled={isPending || cart.length === 0}
              onClick={() => handleSubmitAndPay(true)}
              className="py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Banknote className="h-4 w-4" />
              Encaisser
            </button>
          </div>
        </div>
      </div>

      {/* Modal Variantes & Modificateurs */}
      {configuringItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-5 space-y-4">
            <h3 className="text-lg font-bold text-foreground">
              {configuringItem.nameFr}
            </h3>

            {configuringItem.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">
                  Variante
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {configuringItem.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                        selectedVariantId === v.id
                          ? "bg-white text-slate-950 border-white"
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
                            : "bg-background text-muted-foreground border-border"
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
              placeholder="Note cuisine (ex: sans oignons, bien cuit...)"
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfiguringItem(null)}
                className="px-4 py-2 rounded-xl bg-muted text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmItemConfig}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
              >
                Ajouter au ticket
              </button>
            </div>
          </div>
        </div>
      )}
      <PaymentMethodModal
        isOpen={Boolean(pendingPaymentOrder)}
        amountDZD={pendingPaymentOrder?.order.totalAmountDZD}
        label={
          pendingPaymentOrder?.order.orderType === "TAKEAWAY"
            ? `Click & Collect ${pendingPaymentOrder.order.pickupCode ?? ""}`
            : pendingPaymentOrder?.order.tableName ?? "Sur place"
        }
        isPending={isPending}
        onClose={() => setPendingPaymentOrder(null)}
        onSelect={(method) => {
          const target = pendingPaymentOrder;
          if (!target) return;
          setPendingPaymentOrder(null);
          startTransition(async () => {
            if (target.mode === "PICKUP") {
              const res = await confirmTakeawayPickup(
                target.order.id,
                undefined,
                method
              );
              setFeedback({
                type: res.success ? "success" : "error",
                text:
                  (res.success ? res.message : res.error) ??
                  "Commande mise à jour.",
              });
            } else {
              await registerOrderPayment(
                target.order.id,
                target.order.totalAmountDZD,
                method
              );
            }
            router.refresh();
          });
        }}
      />
      <PinQuickSwitchModal
        isOpen={showPinModal}
        restaurantId={restaurantId}
        onSuccess={(member) => {
          setActiveServer(member);
          setFeedback({
            type: "success",
            text: `Session caisse basculée sur ${member.name} (${member.role}).`,
          });
        }}
        onClose={() => setShowPinModal(false)}
      />
    </div>
  );
}
