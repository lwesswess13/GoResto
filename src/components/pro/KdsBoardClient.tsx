"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OrderItemStatus, OrderType, PrepStation, TableOrderStatus } from "@prisma/client";
import {
  ChefHat,
  Clock,
  Flame,
  CheckCircle2,
  Utensils,
  Wifi,
  WifiOff,
  Filter,
  ShoppingBag,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import {
  updateOrderItemStatus,
  confirmTakeawayPickup,
  markTakeawayNoShow,
} from "@/modules/pos/actions";
import { toggleTakeawayPause } from "@/modules/pro/settings-actions";
import { useKdsAlerts } from "@/hooks/use-kds-alerts";
import { AlertSoundToggle } from "./AlertSoundToggle";
import {
  OrderElapsedTimer,
  getTimerTopBorderClass,
} from "./OrderElapsedTimer";
import { PaymentMethodModal } from "./PaymentMethodModal";
import { useOfflineSync } from "@/hooks/use-offline-sync";
import { NetworkStatusBanner } from "./NetworkStatusBanner";
import { enqueueOfflineMutation } from "@/lib/offline-queue";

export interface KdsModifierDTO {
  optionId: string;
  name: string;
  priceDeltaDZD: number;
}

export interface KdsOrderItemDTO {
  id: string;
  menuItemName: string;
  variantName: string | null;
  modifiers: KdsModifierDTO[];
  quantity: number;
  status: OrderItemStatus;
  station: PrepStation;
  notes: string | null;
  createdAt: string;
}

export interface KdsOrderTicketDTO {
  id: string;
  orderType: OrderType;
  orderStatus?: TableOrderStatus;
  tableName: string | null;
  customerName?: string | null;
  pickupCode?: string | null;
  pickupTime?: string | null;
  submittedAt: string;
  items: KdsOrderItemDTO[];
}

export interface KdsBoardClientProps {
  restaurantId: string;
  restaurantName: string;
  hasClickAndCollect?: boolean;
  initialIsTakeawayPaused?: boolean;
  requirePaymentType?: boolean;
  kdsWarnMinutes?: number;
  kdsUrgentMinutes?: number;
  initialTickets: KdsOrderTicketDTO[];
}

const STATION_LABELS: Record<PrepStation | "ALL", string> = {
  ALL: "Tous les postes",
  HOT_KITCHEN: "Poste Chaud",
  COLD_KITCHEN: "Poste Froid",
  GRILL: "Grill / Rôtisserie",
  BAR: "Bar / Boissons",
  PASTRY: "Pâtisserie",
};

const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: "Sur place",
  TAKEAWAY: "À emporter",
  DELIVERY: "Livraison",
};

function createOfflineStatusMutation(
  restaurantId: string,
  itemId: string,
  status: OrderItemStatus
) {
  return {
    clientMutationId:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
    restaurantId,
    type: "UPDATE_ITEM_STATUS" as const,
    payload: { itemId, status },
    createdAt: Date.now(),
  };
}

export function KdsBoardClient({
  restaurantId,
  restaurantName,
  hasClickAndCollect = false,
  initialIsTakeawayPaused = false,
  requirePaymentType = false,
  kdsWarnMinutes = 10,
  kdsUrgentMinutes = 18,
  initialTickets,
}: KdsBoardClientProps) {
  const router = useRouter();
  const [pendingPickupTicket, setPendingPickupTicket] =
    useState<KdsOrderTicketDTO | null>(null);
  const swipeStartXRef = React.useRef<number | null>(null);
  const [prevInitialTickets, setPrevInitialTickets] =
    useState<KdsOrderTicketDTO[]>(initialTickets);
  const [tickets, setTickets] = useState<KdsOrderTicketDTO[]>(initialTickets);
  const [stationFilter, setStationFilter] = useState<PrepStation | "ALL">(
    "ALL"
  );
  const [orderTypeFilter, setOrderTypeFilter] = useState<
    "ALL" | "DINE_IN" | "TAKEAWAY"
  >("ALL");
  const [isTakeawayPaused, setIsTakeawayPaused] = useState(
    initialIsTakeawayPaused
  );
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [confirmNoShowTicketId, setConfirmNoShowTicketId] = useState<
    string | null
  >(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isPending, startTransition] = useTransition();

  const kdsAlerts = useKdsAlerts(restaurantId);
  const offlineSync = useOfflineSync(restaurantId, () => router.refresh());

  if (prevInitialTickets !== initialTickets) {
    setPrevInitialTickets(initialTickets);
    setTickets(initialTickets);
  }

  useEffect(() => {
    kdsAlerts.registerOrders(tickets);
  }, [tickets, kdsAlerts]);

  // Live timer every 1 second for real-time MM:SS countdowns
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time SSE subscription
  useEffect(() => {
    const source = new EventSource(
      `/api/pro/realtime?restaurantId=${encodeURIComponent(restaurantId)}`
    );

    source.addEventListener("connected", () => {
      setIsConnected(true);
    });

    source.addEventListener("pos_event", () => {
      router.refresh();
    });

    source.onerror = () => {
      setIsConnected(false);
    };

    return () => {
      source.close();
    };
  }, [restaurantId, router]);

  const handleAdvanceStatus = (
    itemId: string,
    nextStatus: OrderItemStatus,
    orderId?: string
  ) => {
    if (orderId) {
      kdsAlerts.acknowledgeOrderAlert(orderId);
    }

    // Optimistic update
    setTickets((prev) =>
      prev
        .map((ticket) => ({
          ...ticket,
          items: ticket.items
            .map((it) =>
              it.id === itemId ? { ...it, status: nextStatus } : it
            )
            .filter((it) => it.status !== "SERVED"),
        }))
        .filter((t) => t.items.length > 0)
    );

    if (!offlineSync.isOnline) {
      enqueueOfflineMutation(
        createOfflineStatusMutation(restaurantId, itemId, nextStatus)
      );
      return;
    }

    startTransition(async () => {
      await updateOrderItemStatus(itemId, nextStatus);
      router.refresh();
    });
  };

  const columns: {
    status: OrderItemStatus;
    title: string;
    accentClass: string;
    nextStatus: OrderItemStatus;
    actionLabel: string;
  }[] = [
    {
      status: "QUEUED",
      title: "En attente (À lancer)",
      accentClass: "border-slate-600 bg-card",
      nextStatus: "COOKING",
      actionLabel: "Lancer",
    },
    {
      status: "COOKING",
      title: "En préparation",
      accentClass: "border-amber-500/60 bg-amber-950/30",
      nextStatus: "READY",
      actionLabel: "Prêt",
    },
    {
      status: "READY",
      title: "Prêt au passe",
      accentClass: "border-emerald-500/60 bg-emerald-950/30",
      nextStatus: "SERVED",
      actionLabel: "Servi",
    },
  ];

  const flattenedByColumn = useMemo(() => {
    const result: Record<
      "QUEUED" | "COOKING" | "READY",
      {
        ticket: KdsOrderTicketDTO;
        item: KdsOrderItemDTO;
        elapsedMin: number;
      }[]
    > = {
      QUEUED: [],
      COOKING: [],
      READY: [],
    };

    for (const ticket of tickets) {
      if (orderTypeFilter !== "ALL" && ticket.orderType !== orderTypeFilter) {
        continue;
      }
      const elapsedMin = Math.max(
        0,
        Math.floor((nowMs - new Date(ticket.submittedAt).getTime()) / 60000)
      );
      for (const item of ticket.items) {
        if (stationFilter !== "ALL" && item.station !== stationFilter) {
          continue;
        }
        if (
          item.status === "QUEUED" ||
          item.status === "COOKING" ||
          item.status === "READY"
        ) {
          result[item.status].push({ ticket, item, elapsedMin });
        }
      }
    }
    return result;
  }, [tickets, stationFilter, orderTypeFilter, nowMs]);

  const getUrgencyStyle = (elapsedMin: number) => {
    if (elapsedMin > 20) {
      return {
        badge: "bg-rose-600 text-white animate-pulse",
        border: "border-rose-500 ring-1 ring-rose-500/60",
      };
    }
    if (elapsedMin >= 10) {
      return {
        badge: "bg-amber-500 text-slate-950",
        border: "border-amber-500/70",
      };
    }
    return {
      badge: "bg-emerald-600 text-white",
      border: "border-emerald-600/50",
    };
  };

  return (
    <div className="min-h-[82vh] rounded-2xl bg-background text-foreground p-4 sm:p-6 border border-border space-y-5">
      <NetworkStatusBanner
        isOnline={offlineSync.isOnline}
        pendingCount={offlineSync.pendingCount}
        isSyncing={offlineSync.isSyncing}
        justSynced={offlineSync.justSynced}
      />
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-rose-600 text-white shadow-lg">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              KDS Cuisine Temps Réel
            </h1>
            <p className="text-xs text-muted-foreground">
              {restaurantName} • {tickets.length} ticket(s) actif(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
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
          <AlertSoundToggle
            soundEnabled={kdsAlerts.soundEnabled}
            audioUnlocked={kdsAlerts.audioUnlocked}
            onToggle={kdsAlerts.toggleSound}
            onTestSound={kdsAlerts.testSound}
          />
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
              isConnected
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
            }`}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5" /> Temps réel actif
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" /> Reconnexion...
              </>
            )}
          </span>
          <span className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 text-xs font-bold">
            &lt; {kdsWarnMinutes} min
          </span>
          <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-bold">
            {kdsWarnMinutes}-{kdsUrgentMinutes} min
          </span>
          <span className="px-2.5 py-1.5 rounded-lg bg-rose-600/25 text-rose-400 text-xs font-bold">
            &gt; {kdsUrgentMinutes} min
          </span>
        </div>
      </div>

      {/* Station & OrderType Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
          {(Object.keys(STATION_LABELS) as (PrepStation | "ALL")[]).map(
            (station) => (
              <button
                key={station}
                type="button"
                onClick={() => setStationFilter(station)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  stationFilter === station
                    ? "bg-white text-slate-950 shadow-sm"
                    : "bg-card text-muted-foreground border border-border hover:bg-muted"
                }`}
              >
                {STATION_LABELS[station]}
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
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
              onClick={() => setOrderTypeFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                orderTypeFilter === tab.key
                  ? "bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-foreground shadow-xs"
                  : "bg-card text-muted-foreground border border-border hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dense Responsive Grid of Active KDS Cards */}
      {(() => {
        const allEntries = [
          ...flattenedByColumn.QUEUED.map((e) => ({ ...e, col: columns[0] })),
          ...flattenedByColumn.COOKING.map((e) => ({ ...e, col: columns[1] })),
          ...flattenedByColumn.READY.map((e) => ({ ...e, col: columns[2] })),
        ];

        if (allEntries.length === 0) {
          return (
            <div className="rounded-2xl border border-border bg-card flex flex-col items-center justify-center text-slate-500 py-16">
              <Utensils className="h-8 w-8 mb-2 opacity-40" />
              <p className="text-xs font-medium">Aucun plat en attente</p>
            </div>
          );
        }

        return (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 max-h-[76vh] overflow-y-auto pr-1">
            {allEntries.map(({ ticket, item, col }) => {
              const topBorder = getTimerTopBorderClass(
                ticket.submittedAt,
                nowMs,
                kdsWarnMinutes,
                kdsUrgentMinutes
              );
              const isHighlighted = Boolean(
                kdsAlerts.highlightedOrderIds[ticket.id] ||
                  kdsAlerts.newQrOrderIds[ticket.id]
              );
              const statusBadgeClass =
                col.status === "QUEUED"
                  ? "bg-slate-700 text-foreground"
                  : col.status === "COOKING"
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
              const statusShortLabel =
                col.status === "QUEUED"
                  ? "À LANCER"
                  : col.status === "COOKING"
                    ? "EN PRÉP."
                    : "PRÊT";

              return (
                <div
                  key={item.id}
                  onTouchStart={(e) => {
                    swipeStartXRef.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    if (swipeStartXRef.current === null) return;
                    const endX = e.changedTouches[0]?.clientX ?? 0;
                    const deltaX = endX - swipeStartXRef.current;
                    swipeStartXRef.current = null;
                    if (deltaX > 65 && col.status !== "READY") {
                      handleAdvanceStatus(item.id, col.nextStatus, ticket.id);
                    }
                  }}
                  onClick={() => {
                    if (isHighlighted) {
                      kdsAlerts.acknowledgeOrderAlert(ticket.id);
                    }
                  }}
                  className={`rounded-xl bg-card border border-border p-2.5 flex flex-col justify-between gap-2 shadow-sm transition-all ${topBorder} ${
                    isHighlighted
                      ? "border-amber-500 ring-2 ring-amber-500/70 animate-pulse"
                      : ""
                  }`}
                >
                  <div className="space-y-1.5">
                    {/* Top row: Table/Takeaway + Timer */}
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        {isHighlighted && (
                          <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-[9px] font-bold text-foreground leading-none">
                            NOUVEAU
                          </span>
                        )}
                        {ticket.orderType === "TAKEAWAY" ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-[#D94E28] to-[#F59E0B] text-[10px] font-bold text-foreground leading-none">
                            <ShoppingBag className="h-2.5 w-2.5 shrink-0" />
                            À EMPORTER
                            {ticket.pickupCode
                              ? ` #${ticket.pickupCode.replace(/^#/, "")}`
                              : ""}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-muted text-[11px] font-bold text-foreground leading-none">
                            {ticket.tableName ??
                              ORDER_TYPE_LABELS[ticket.orderType]}
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold leading-none ${statusBadgeClass}`}
                        >
                          {statusShortLabel}
                        </span>
                      </div>

                      <OrderElapsedTimer
                        createdAt={ticket.submittedAt}
                        orderType={ticket.orderType}
                        pickupTime={ticket.pickupTime}
                        nowMs={nowMs}
                        warnMinutes={kdsWarnMinutes}
                        urgentMinutes={kdsUrgentMinutes}
                      />
                    </div>

                    {/* Takeaway meta or Station */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="font-semibold">
                        {STATION_LABELS[item.station]}
                      </span>
                      {ticket.orderType === "TAKEAWAY" && ticket.customerName && (
                        <span className="text-amber-300 font-bold truncate">
                          • {ticket.customerName}
                        </span>
                      )}
                      {ticket.orderType === "TAKEAWAY" && ticket.pickupTime && (
                        <span className="font-mono text-amber-300">
                          •{" "}
                          {new Date(ticket.pickupTime).toLocaleTimeString(
                            "fr-FR",
                            { hour: "2-digit", minute: "2-digit" }
                          )}
                        </span>
                      )}
                    </div>

                    {/* Dish + Qty */}
                    <div>
                      <p className="text-xs font-bold text-foreground leading-tight">
                        <span className="text-amber-400 mr-1">
                          {item.quantity}×
                        </span>
                        {item.menuItemName}
                      </p>
                      {item.variantName && (
                        <p className="text-[10px] font-semibold text-sky-400 truncate">
                          {item.variantName}
                        </p>
                      )}
                      {item.modifiers.length > 0 && (
                        <p className="text-[10px] text-muted-foreground truncate">
                          + {item.modifiers.map((m) => m.name).join(", ")}
                        </p>
                      )}
                      {item.notes && (
                        <p className="mt-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-medium leading-tight">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Compact Action Buttons */}
                  {col.status === "READY" &&
                  ticket.orderType === "TAKEAWAY" &&
                  ticket.orderStatus === "READY_FOR_PICKUP" ? (
                    <div className="flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (requirePaymentType) {
                            setPendingPickupTicket(ticket);
                            return;
                          }
                          startTransition(async () => {
                            await confirmTakeawayPickup(
                              ticket.id,
                              undefined,
                              "CASH"
                            );
                            router.refresh();
                          });
                        }}
                        className="flex-1 py-1.5 px-2 rounded-lg font-bold text-[10px] uppercase tracking-wide flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Remise (Code OK)
                      </button>
                      {confirmNoShowTicketId === ticket.id ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await markTakeawayNoShow(ticket.id);
                              setConfirmNoShowTicketId(null);
                              router.refresh();
                            });
                          }}
                          className="px-2 py-1.5 rounded-lg font-bold text-[10px] bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50"
                        >
                          OK ?
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => setConfirmNoShowTicketId(ticket.id)}
                          className="px-2 py-1.5 rounded-lg font-bold text-[10px] bg-muted hover:bg-rose-950/60 border border-border hover:border-rose-500/40 text-muted-foreground hover:text-rose-300 disabled:opacity-50"
                        >
                          No-Show
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleAdvanceStatus(item.id, col.nextStatus, ticket.id)
                      }
                      className="min-h-[48px] w-full py-2 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-transform active:scale-[0.97] bg-white text-slate-950 hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                    >
                      {col.status === "QUEUED" && (
                        <Flame className="h-3.5 w-3.5 text-amber-600" />
                      )}
                      {col.status === "COOKING" && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      {col.status === "READY" && ticket.orderType === "TAKEAWAY"
                        ? "Remise (Code OK)"
                        : col.actionLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}
      <PaymentMethodModal
        isOpen={Boolean(pendingPickupTicket)}
        label={
          pendingPickupTicket
            ? `Click & Collect ${pendingPickupTicket.pickupCode ? `#${pendingPickupTicket.pickupCode.replace(/^#/, "")}` : ""}${pendingPickupTicket.customerName ? ` • ${pendingPickupTicket.customerName}` : ""}`
            : undefined
        }
        isPending={isPending}
        onClose={() => setPendingPickupTicket(null)}
        onSelect={(method) => {
          const target = pendingPickupTicket;
          if (!target) return;
          setPendingPickupTicket(null);
          startTransition(async () => {
            await confirmTakeawayPickup(target.id, undefined, method);
            router.refresh();
          });
        }}
      />
    </div>
  );
}
