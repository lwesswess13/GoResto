"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { ReservationStatus } from "@prisma/client";
import {
  Users,
  Clock,
  Receipt,
  Utensils,
  Volume2,
  VolumeX,
  PlusCircle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Armchair,
  UserCheck,
} from "lucide-react";
import { openTableOrder, closeAndFreeTable } from "@/modules/pos/actions";
import {
  QuickOrderDrawer,
  MenuCategoryWithItems,
  ActiveOrderData,
} from "./QuickOrderDrawer";
import { SplitPaymentModal } from "./SplitPaymentModal";
import { ReliabilityScorePill } from "./ReliabilityScoreBadge";
import { CustomerCrmDrawer } from "./CustomerCrmDrawer";
import { useKdsAlerts } from "@/hooks/use-kds-alerts";
import { AlertSoundToggle } from "./AlertSoundToggle";

export interface FloorPlanTable {
  id: string;
  name: string;
  minCovers: number;
  maxCovers: number;
  areaName: string;
  liveStatus?: string;
  waitingSinceIso?: string | null;
}

export interface FloorPlanReservation {
  id: string;
  time: string;
  covers: number;
  guestName: string;
  guestPhone?: string;
  reliabilityScore?: number;
  promoDiscountPercent?: number | null;
  requiresManualConfirm?: boolean;
  status: ReservationStatus;
  tableId: string | null;
}

export interface InteractiveFloorPlanProps {
  restaurantId: string;
  restaurantName?: string;
  avgFirstOrderMinutes?: number | null;
  tables: FloorPlanTable[];
  currentReservations?: FloorPlanReservation[];
  menuCategories?: MenuCategoryWithItems[];
}

export function InteractiveFloorPlan({
  restaurantId,
  restaurantName = "Mon Restaurant",
  avgFirstOrderMinutes = null,
  tables,
  currentReservations = [],
  menuCategories = [],
}: InteractiveFloorPlanProps) {
  const router = useRouter();
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedTable, setSelectedTable] = useState<FloorPlanTable | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [paymentOrder, setPaymentOrder] = useState<{
    order: ActiveOrderData;
    tableName: string;
    tableId: string;
  } | null>(null);
  const [loadingTableId, setLoadingTableId] = useState<string | null>(null);
  const [areaFilter, setAreaFilter] = useState<string>("ALL");
  const [crmTarget, setCrmTarget] = useState<{
    tableName: string;
    guestPhone: string;
    guestName: string;
  } | null>(null);

  const liveAlerts = useKdsAlerts(restaurantId);

  const prevReadyCountRef = useRef<number>(0);

  // Synthétiseur Web Audio API natif (Carillon harmonique 2 notes)
  const playChime = useCallback(
    (type: "NOTIFICATION" | "SUCCESS" | "BILL" = "NOTIFICATION") => {
      if (!soundEnabled || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(ctx.destination);

        const now = ctx.currentTime;

        if (type === "SUCCESS") {
          osc1.type = "sine";
          osc2.type = "triangle";
          osc1.frequency.setValueAtTime(587.33, now); // D5
          osc1.frequency.setValueAtTime(880, now + 0.12); // A5
          osc2.frequency.setValueAtTime(293.66, now);
          osc2.frequency.setValueAtTime(440, now + 0.12);
        } else if (type === "BILL") {
          osc1.type = "sine";
          osc2.type = "sine";
          osc1.frequency.setValueAtTime(659.25, now); // E5
          osc1.frequency.setValueAtTime(783.99, now + 0.15); // G5
          osc2.frequency.setValueAtTime(329.63, now);
          osc2.frequency.setValueAtTime(392.0, now + 0.15);
        } else {
          osc1.type = "sine";
          osc2.type = "triangle";
          osc1.frequency.setValueAtTime(523.25, now); // C5
          osc1.frequency.setValueAtTime(659.25, now + 0.14); // E5
          osc2.frequency.setValueAtTime(261.63, now);
          osc2.frequency.setValueAtTime(329.63, now + 0.14);
        }

        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.46);
        osc2.stop(now + 0.46);
      } catch {
        // Mode silencieux si l'audio context n'est pas encore autorisé par le navigateur
      }
    },
    [soundEnabled]
  );

  // Mise à jour du chronomètre local chaque seconde
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const getTableVisualState = (table: FloorPlanTable) => {
    const activeRes = currentReservations.find(
      (r) =>
        r.tableId === table.id &&
        r.status !== "CANCELLED_BY_CUSTOMER" &&
        r.status !== "CANCELLED_BY_RESTAURANT" &&
        r.status !== "COMPLETED" &&
        r.status !== "REJECTED"
    );

    if (activeRes?.status === "SEATED") {
      return {
        code: "OCCUPIED",
        label: `À table (${activeRes.guestName})`,
        bgClass: "bg-rose-500/10 border-rose-500 text-rose-950 dark:text-rose-100 shadow-rose-500/10",
        badgeClass: "bg-[#D94E28] text-foreground",
        dotClass: "bg-[#D94E28] animate-pulse",
        activeRes,
      };
    }

    if (activeRes?.status === "CONFIRMED" || activeRes?.status === "PENDING") {
      return {
        code: "RESERVED_SOON",
        label: `Réservée à ${activeRes.time}`,
        bgClass: "bg-amber-500/15 border-amber-500 text-amber-950 dark:text-amber-100 shadow-amber-500/10",
        badgeClass: "bg-amber-500 text-zinc-950 font-bold",
        dotClass: "bg-amber-500 animate-bounce",
        activeRes,
      };
    }

    return {
      code: "FREE",
      label: "Libre",
      bgClass: "bg-emerald-500/10 border-emerald-500/70 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-500/20",
      badgeClass: "bg-emerald-600 text-white",
      dotClass: "bg-emerald-500",
      activeRes: null,
    };
  };

  const handleTableClick = async (table: FloorPlanTable) => {
    setSelectedTable(table);
    setIsDrawerOpen(true);
  };

  const handleOpenSplitPayment = (e: React.MouseEvent, table: FloorPlanTable, resId: string) => {
    e.stopPropagation();
    setPaymentOrder({
      order: {
        id: resId,
        status: "BILL_PRINTED",
        totalAmountDZD: 0,
        items: [],
        payments: [],
      },
      tableName: table.name,
      tableId: table.id,
    });
  };

  const handleQuickFreeTable = async (e: React.MouseEvent, table: FloorPlanTable, resId: string) => {
    e.stopPropagation();
    setLoadingTableId(table.id);
    const res = await closeAndFreeTable(table.id, resId);
    setLoadingTableId(null);
    if (res.success) {
      playChime("SUCCESS");
      router.refresh();
    } else if (res.error) {
      window.alert(res.error);
    }
  };

  const areas = Array.from(new Set(tables.map((t) => t.areaName || "Salle Principale")));

  const filteredTables =
    areaFilter === "ALL"
      ? tables
      : tables.filter((t) => (t.areaName || "Salle Principale") === areaFilter);

  const countFree = tables.filter((t) => getTableVisualState(t).code === "FREE").length;
  const countReserved = tables.filter((t) => getTableVisualState(t).code === "RESERVED_SOON").length;
  const countOccupied = tables.filter((t) => getTableVisualState(t).code === "OCCUPIED").length;

  return (
    <div className="space-y-6">
      {/* Barre d'état & Contrôles Audio / Zones */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[var(--card)] border border-[var(--border)] p-4 rounded-2xl shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Libre ({countFree})
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-700 dark:text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Réservée ({countReserved})
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D94E28]" />
            Occupée ({countOccupied})
          </div>
          {avgFirstOrderMinutes !== null && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-xs font-bold text-[#F59E0B]">
              <Clock className="h-3.5 w-3.5" />
              1re cmd moy. : {avgFirstOrderMinutes} min
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {areas.length > 1 && (
            <div className="flex items-center gap-1 bg-[var(--input-bg)] p-1 rounded-xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setAreaFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  areaFilter === "ALL"
                    ? "bg-[#D94E28] text-foreground"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                Toutes zones
              </button>
              {areas.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaFilter(area)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    areaFilter === area
                      ? "bg-[#D94E28] text-foreground"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          )}

          <AlertSoundToggle
            soundEnabled={liveAlerts.soundEnabled}
            onToggle={liveAlerts.toggleSound}
          />
          <button
            type="button"
            onClick={() => router.refresh()}
            className="p-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] hover:border-[#D94E28] transition-colors"
            title="Actualiser le plan de salle"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Grille Tactile des Tables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredTables.map((table) => {
          const state = getTableVisualState(table);
          const isLoading = loadingTableId === table.id;
          const tableAlert = liveAlerts.tableAlerts[table.id];

          return (
            <div
              key={table.id}
              onClick={() => !isLoading && handleTableClick(table)}
              className={`relative cursor-pointer rounded-3xl border-2 p-5 transition-all duration-200 select-none hover:scale-[1.01] active:scale-[0.99] shadow-sm flex flex-col justify-between min-h-[200px] ${
                tableAlert
                  ? "border-amber-500 ring-2 ring-amber-500/40 " + state.bgClass
                  : state.bgClass
              }`}
            >
              {tableAlert && (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                  <span className="animate-pulse truncate">
                    {tableAlert.kind === "QR_ORDER_RECEIVED"
                      ? "Nouvelle commande QR"
                      : tableAlert.kind === "WAITER_CALLED"
                        ? "Appel serveur"
                        : "Addition demandée"}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      liveAlerts.acknowledgeTableAlert(table.id);
                    }}
                    className="shrink-0 rounded-lg bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950"
                  >
                    Acquitter
                  </button>
                </div>
              )}
              {/* En-tête de la carte Table */}
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70 block">
                      {table.areaName || "Salle Principale"}
                    </span>
                    <h3 className="text-xl font-extrabold tracking-tight">
                      {table.name}
                    </h3>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5 ${state.badgeClass}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${state.dotClass}`} />
                    {state.label}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold opacity-90">
                  <span className="inline-flex items-center gap-1 opacity-80">
                    <Users className="h-3.5 w-3.5" />
                    {table.minCovers === table.maxCovers
                      ? `${table.minCovers} couverts`
                      : `${table.minCovers} à ${table.maxCovers} couverts`}
                  </span>
                  {table.waitingSinceIso && (() => {
                    const waitMin = Math.max(
                      0,
                      Math.floor(
                        (nowMs - new Date(table.waitingSinceIso).getTime()) /
                          60000
                      )
                    );
                    const badgeStyle =
                      waitMin > 10
                        ? "bg-rose-600 text-white animate-pulse"
                        : waitMin >= 5
                          ? "bg-[#F59E0B] text-slate-950"
                          : "bg-slate-700/80 text-foreground";
                    const label =
                      waitMin > 10
                        ? `Priorité serveur · ${waitMin}m`
                        : waitMin >= 5
                          ? `À vérifier · ${waitMin}m`
                          : `Lisent carte · ${waitMin}m`;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${badgeStyle}`}
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {label}
                      </span>
                    );
                  })()}
                </div>

                {/* Info Réservation imminente ou en cours */}
                {state.activeRes && (
                  <div className="mt-3 p-2.5 rounded-xl bg-white/70 dark:bg-zinc-900/70 border border-current/10 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-extrabold truncate">
                        {state.activeRes.guestName} ({state.activeRes.covers} pers.)
                      </p>
                      {state.activeRes.promoDiscountPercent ? (
                        <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-400 border border-emerald-500/30">
                          -{state.activeRes.promoDiscountPercent}%
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] opacity-75">
                      Heure prévue : {state.activeRes.time}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {typeof state.activeRes.reliabilityScore === "number" ? (
                        <ReliabilityScorePill
                          score={state.activeRes.reliabilityScore}
                          compact
                          requiresManualConfirm={state.activeRes.requiresManualConfirm}
                        />
                      ) : (
                        <span />
                      )}
                      {state.activeRes.guestPhone && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCrmTarget({
                              tableName: table.name,
                              guestPhone: state.activeRes!.guestPhone!,
                              guestName: state.activeRes!.guestName,
                            });
                          }}
                          title="Ouvrir la fiche Mini-CRM du client"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400 hover:bg-amber-500/25 transition"
                        >
                          <UserCheck className="h-3 w-3" />
                          <span>CRM</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Pied de carte : Actions rapides */}
              <div className="pt-4 mt-4 border-t border-current/10">
                {state.code === "OCCUPIED" && state.activeRes ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleOpenSplitPayment(e, table, state.activeRes!.id)}
                      className="px-3 py-2 rounded-xl bg-card text-foreground dark:bg-white dark:text-zinc-900 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Encaisser</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleQuickFreeTable(e, table, state.activeRes!.id)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-emerald-700 transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Libérer</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Utensils className="h-4 w-4" />
                      {isLoading ? "Chargement..." : "Gérer la table"}
                    </span>
                    <PlusCircle className="h-5 w-5" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tiroir de Commande Rapide */}
      {selectedTable && (
        <QuickOrderDrawer
          isOpen={isDrawerOpen}
          onClose={() => {
            setIsDrawerOpen(false);
            setSelectedTable(null);
          }}
          table={selectedTable}
          restaurantId={restaurantId}
          menuCategories={menuCategories}
        />
      )}

      {/* Modal d'Encaissement & Split Bill */}
      {paymentOrder && (
        <SplitPaymentModal
          isOpen={Boolean(paymentOrder)}
          onClose={() => setPaymentOrder(null)}
          order={paymentOrder.order}
          tableId={paymentOrder.tableId}
          tableName={paymentOrder.tableName}
          restaurantName={restaurantName}
          onPaymentComplete={() => {
            playChime("SUCCESS");
            setPaymentOrder(null);
            router.refresh();
          }}
        />
      )}

      {/* Toasts temps réel non bloquants en haut à droite */}
      {liveAlerts.toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full">
          {liveAlerts.toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-card px-4 py-3 text-xs font-bold text-foreground shadow-2xl backdrop-blur-md"
            >
              <span className="truncate">{t.message}</span>
              <button
                type="button"
                onClick={() => liveAlerts.dismissToast(t.id)}
                className="shrink-0 text-[10px] text-amber-400 hover:underline"
              >
                OK
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Fiche Mini-CRM Client */}
      {crmTarget && (
        <CustomerCrmDrawer
          restaurantId={restaurantId}
          tableName={crmTarget.tableName}
          guestPhone={crmTarget.guestPhone}
          guestName={crmTarget.guestName}
          onClose={() => setCrmTarget(null)}
        />
      )}
    </div>
  );
}
