"use client";

import { useState, useActionState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { createReservation, ReservationFormState } from "@/modules/reservations/actions";
import { trackFrictionEvent } from "@/lib/telemetry";
import { format, addDays } from "date-fns";
import { fr } from "date-fns/locale";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogIn,
} from "lucide-react";
import {
  matchPromoForSlot,
  PublicPromoSlot,
} from "./PromoSlotSelector";

interface SlotInfo {
  time: string;
  available: boolean;
  reason?: "CLOSED" | "TABLES_FULL" | "PAST";
  remainingTablesCount: number;
}

interface ReservationCardProps {
  restaurantId: string;
  restaurantName?: string;
  minNoticeMinutes?: number;
  initialTime?: string;
  promoSlots?: PublicPromoSlot[];
}

export function ReservationCard({
  restaurantId,
  restaurantName = "le restaurant",
  initialTime,
  promoSlots = [],
}: ReservationCardProps) {
  const { data: session, status } = useSession();
  const isLoggedIn = status === "authenticated";
  const currentPath = usePathname() || "/";

  const [selectedCovers, setSelectedCovers] = useState(2);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [specialRequests, setSpecialRequests] = useState("");

  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [blockDuration, setBlockDuration] = useState<number>(90);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  const [state, formAction, isPending] = useActionState<ReservationFormState | null, FormData>(
    createReservation,
    null
  );
  const hasInteractedRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    if (state?.success) {
      completedRef.current = true;
      trackFrictionEvent({
        eventType: "RESERVATION_CONFIRMED",
        restaurantId,
        metadata: { covers: selectedCovers, time: selectedTime },
      });
    } else if (state?.error) {
      trackFrictionEvent({
        eventType: "VALIDATION_ERROR",
        restaurantId,
        step: "submit",
        errorMessage: state.error,
      });
    }
  }, [state, restaurantId, selectedCovers, selectedTime]);

  useEffect(() => {
    return () => {
      if (hasInteractedRef.current && !completedRef.current) {
        trackFrictionEvent({
          eventType: "RESERVATION_ABANDONED",
          restaurantId,
          step: "slot_selection",
        });
      }
    };
  }, [restaurantId]);

  const dates = Array.from({ length: 7 }).map((_, i) => {
    const d = addDays(new Date(), i);
    return {
      value: format(d, "yyyy-MM-dd"),
      label:
        i === 0
          ? "Aujourd'hui"
          : i === 1
            ? "Demain"
            : format(d, "EEE d MMM", { locale: fr }),
    };
  });

  // Recharger la disponibilité dynamique des tables dès que date ou couverts changent
  useEffect(() => {
    let isCancelled = false;
    async function fetchAvailability() {
      setIsLoadingSlots(true);
      try {
        const res = await fetch(
          `/api/availability?restaurantId=${restaurantId}&date=${selectedDate}&covers=${selectedCovers}`
        );
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled) {
            setSlots(data.slots || []);
            setBlockDuration(data.blockDurationMinutes || 90);

            // Si le créneau demandé (initialTime) ou le premier créneau libre est disponible, le sélectionner
            const preferredSlot = initialTime
              ? data.slots.find((s: SlotInfo) => s.time === initialTime && s.available)
              : null;
            const firstAvailable = data.slots.find((s: SlotInfo) => s.available);
            if (Array.isArray(data.slots) && data.slots.length > 0 && !firstAvailable) {
              trackFrictionEvent({
                eventType: "NO_SLOTS_AVAILABLE",
                restaurantId,
                metadata: { date: selectedDate, covers: selectedCovers },
              });
            }
            setSelectedTime(
              preferredSlot ? preferredSlot.time : firstAvailable ? firstAvailable.time : null
            );
          }
        }
      } catch (err) {
        console.error("Erreur chargement créneaux:", err);
      } finally {
        if (!isCancelled) setIsLoadingSlots(false);
      }
    }

    fetchAvailability();
    return () => {
      isCancelled = true;
    };
  }, [restaurantId, selectedDate, selectedCovers, initialTime]);

  if (state?.success && state.referenceNumber) {
    return (
      <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-[var(--foreground)]">Réservation Confirmée !</h3>
        <p className="text-xs text-[var(--muted-foreground)]">
          Votre table pour {selectedCovers} personne(s) est réservée chez {restaurantName}.
        </p>
        <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-2xl font-mono text-xs font-bold">
          Référence : <span className="text-[#D94E28]">{state.referenceNumber}</span>
        </div>
        <a
          href="/account/reservations"
          className="inline-block px-4 py-2 bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold rounded-xl transition-colors"
        >
          Voir mes réservations
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 space-y-4 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-3 flex items-center justify-between">
        <h3 className="text-base font-bold">Réserver une table</h3>
        <span className="text-[11px] font-medium tabular-nums text-[var(--muted-foreground)]">
          Service ~{blockDuration} min
        </span>
      </div>

      {state?.error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {!isLoggedIn && status !== "loading" ? (
        <div className="p-4 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-center space-y-3">
          <p className="text-xs text-[var(--muted-foreground)]">
            Connectez-vous pour finaliser votre réservation.
          </p>
          <a
            href={`/login?callbackUrl=${encodeURIComponent(currentPath)}`}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold rounded-lg transition-colors"
          >
            <LogIn className="h-3.5 w-3.5" />
            Se connecter
          </a>
        </div>
      ) : (
        <form action={formAction} className="space-y-4 text-xs">
          <input type="hidden" name="restaurantId" value={restaurantId} />
          <input type="hidden" name="date" value={selectedDate} />
          <input type="hidden" name="time" value={selectedTime || ""} />
          <input type="hidden" name="covers" value={selectedCovers} />
          <input
            type="hidden"
            name="promoSlotId"
            value={
              selectedTime
                ? matchPromoForSlot(promoSlots, selectedDate, selectedTime, selectedCovers)?.id ?? ""
                : ""
            }
          />

          {/* Couverts */}
          <div>
            <label className="block font-semibold mb-1.5 text-[var(--muted-foreground)] uppercase tracking-wider text-[10px]">
              Couverts
            </label>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[1, 2, 3, 4, 5, 6, 8].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    hasInteractedRef.current = true;
                    setSelectedCovers(num);
                  }}
                  className={`h-9 w-9 rounded-lg font-bold tabular-nums flex items-center justify-center transition-colors shrink-0 ${
                    selectedCovers === num
                      ? "bg-[#D94E28] text-white"
                      : "bg-[var(--input-bg)] border border-[var(--border)] hover:border-[#D94E28]"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <div>
            <label className="block font-semibold mb-1.5 text-[var(--muted-foreground)] uppercase tracking-wider text-[10px]">
              Date
            </label>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {dates.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => {
                    hasInteractedRef.current = true;
                    setSelectedDate(d.value);
                  }}
                  className={`px-3 py-2 rounded-lg font-semibold text-[11px] shrink-0 transition-colors ${
                    selectedDate === d.value
                      ? "bg-[#D94E28] text-white"
                      : "bg-[var(--input-bg)] border border-[var(--border)] hover:border-[#D94E28]"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Service */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block font-semibold text-[var(--muted-foreground)] uppercase tracking-wider text-[10px]">
                Service
              </label>
              {isLoadingSlots && <Loader2 className="h-3 w-3 animate-spin text-[#D94E28]" />}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {slots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                const isFull = !slot.available;
                const promo = slot.available
                  ? matchPromoForSlot(promoSlots, selectedDate, slot.time, selectedCovers)
                  : null;

                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={isFull}
                    onClick={() => {
                      hasInteractedRef.current = true;
                      setSelectedTime(slot.time);
                    }}
                    title={
                      isFull
                        ? "Complet"
                        : promo
                          ? `${slot.remainingTablesCount} table(s) · Promo -${promo.discountPercent}%`
                          : `${slot.remainingTablesCount} table(s)`
                    }
                    className={`py-2 rounded-lg text-center font-bold text-[11px] tabular-nums transition-colors relative flex flex-col items-center justify-center ${
                      isFull
                        ? "bg-[var(--muted)] text-[var(--muted-foreground)]/50 line-through cursor-not-allowed border border-dashed border-[var(--border)]"
                        : isSelected
                        ? "bg-[#D94E28] text-white"
                        : promo
                        ? "bg-emerald-500/10 border border-emerald-500/40 text-emerald-400 hover:border-emerald-400"
                        : "bg-[var(--input-bg)] border border-[var(--border)] hover:border-[#D94E28]"
                    }`}
                  >
                    <span>{slot.time}</span>
                    {promo && (
                      <span
                        className={`mt-0.5 rounded px-1 text-[9px] font-extrabold ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        -{promo.discountPercent}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {slots.length > 0 && slots.every((s) => !s.available) && (
              <p className="text-[11px] text-rose-500 font-semibold mt-2 text-center">
                Complet pour {selectedCovers} pers. à cette date.
              </p>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1.5 text-[var(--muted-foreground)] uppercase tracking-wider text-[10px]">
              Note (facultatif)
            </label>
            <input
              type="text"
              name="specialRequests"
              placeholder="Terrasse, chaise haute..."
              value={specialRequests}
              onChange={(e) => {
                hasInteractedRef.current = true;
                setSpecialRequests(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] focus:outline-none focus:border-[#D94E28]"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || !selectedTime}
            className="w-full py-3 bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2 tabular-nums disabled:opacity-50"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Validation...</span>
              </>
            ) : selectedTime ? (
              <span>Confirmer · {selectedTime} · {selectedCovers} pers.</span>
            ) : (
              <span>Choisissez un créneau</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
