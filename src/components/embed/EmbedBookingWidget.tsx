"use client";

import React, { useEffect, useState } from "react";
import { addDays, format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Users,
  CalendarDays,
  Clock,
  CheckCircle2,
  Loader2,
  Sparkles,
  Phone,
  User,
  Mail,
} from "lucide-react";
import {
  AvailabilitySlotItem,
  PromoSlotSelector,
  PublicPromoSlot,
  matchPromoForSlot,
} from "@/components/shared/PromoSlotSelector";
import { createEmbedReservationAction } from "@/modules/reservations/embed-actions";

interface EmbedBookingWidgetProps {
  restaurantId: string;
  restaurantName: string;
  address: string;
  promoSlots: PublicPromoSlot[];
}

export function EmbedBookingWidget({
  restaurantId,
  restaurantName,
  address,
  promoSlots,
}: EmbedBookingWidgetProps) {
  const [covers, setCovers] = useState(2);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedPromoId, setSelectedPromoId] = useState<string | null>(null);
  const [selectedDiscount, setSelectedDiscount] = useState<number | null>(null);

  const [slots, setSlots] = useState<AvailabilitySlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [specialRequests, setSpecialRequests] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    referenceNumber: string;
    status: string;
    promoDiscountPercent?: number | null;
  } | null>(null);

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

  useEffect(() => {
    let active = true;
    const loadSlots = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoadingSlots(true);
      try {
        const res = await fetch(
          `/api/availability?restaurantId=${restaurantId}&date=${selectedDate}&covers=${covers}`
        );
        const data = res.ok ? await res.json() : { slots: [] };
        if (!active) return;
        const nextSlots: AvailabilitySlotItem[] = data.slots || [];
        setSlots(nextSlots);
        const firstOpen = nextSlots.find((s) => s.available);
        if (firstOpen) {
          const promo = matchPromoForSlot(promoSlots, selectedDate, firstOpen.time, covers);
          setSelectedTime(firstOpen.time);
          setSelectedPromoId(promo?.id ?? null);
          setSelectedDiscount(promo?.discountPercent ?? null);
        } else {
          setSelectedTime(null);
          setSelectedPromoId(null);
          setSelectedDiscount(null);
        }
      } catch {
        if (active) setSlots([]);
      } finally {
        if (active) setLoadingSlots(false);
      }
    };
    void loadSlots();

    return () => {
      active = false;
    };
  }, [restaurantId, selectedDate, covers, promoSlots]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTime) {
      setError("Veuillez sélectionner un créneau horaire.");
      return;
    }

    setSubmitting(true);
    setError(null);
    const res = await createEmbedReservationAction({
      restaurantId,
      date: selectedDate,
      time: selectedTime,
      covers,
      guestName,
      guestPhone,
      guestEmail,
      specialRequests,
      promoSlotId: selectedPromoId,
    });
    setSubmitting(false);

    if (res.success && res.referenceNumber) {
      setConfirmation({
        referenceNumber: res.referenceNumber,
        status: res.status || "CONFIRMED",
        promoDiscountPercent: res.promoDiscountPercent,
      });
    } else {
      setError(res.error ?? "Impossible de finaliser la réservation.");
    }
  };

  if (confirmation) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-card p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-foreground">
            {confirmation.status === "PENDING"
              ? "Demande enregistrée !"
              : "Table confirmée !"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {restaurantName} · {selectedDate} à {selectedTime} ({covers} pers.)
          </p>
        </div>

        <div className="inline-block rounded-xl border border-border bg-background px-4 py-2.5">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground block">
            Référence Pass
          </span>
          <span className="font-mono text-base font-extrabold text-[#D94E28]">
            {confirmation.referenceNumber}
          </span>
        </div>

        {confirmation.promoDiscountPercent ? (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Remise -{confirmation.promoDiscountPercent}% appliquée automatiquement sur votre addition.
          </p>
        ) : null}

        {confirmation.status === "PENDING" && (
          <p className="text-xs text-amber-600 dark:text-amber-300">
            Le restaurant vous contactera rapidement par téléphone / WhatsApp pour confirmer votre table.
          </p>
        )}

        <button
          type="button"
          onClick={() => setConfirmation(null)}
          className="w-full rounded-xl border border-border py-2.5 text-xs font-bold text-foreground hover:bg-muted"
        >
          Faire une autre réservation
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-5 space-y-5 shadow-xl"
    >
      <div className="border-b border-border pb-3.5">
        <h1 className="text-base font-extrabold text-foreground">{restaurantName}</h1>
        <p className="text-xs text-muted-foreground mt-0.5">{address}</p>
      </div>

      {/* Couverts */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Users className="h-3.5 w-3.5 text-[#D94E28]" />
          <span>Personnes</span>
        </label>
        <div className="grid grid-cols-6 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].slice(0, 6).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCovers(n)}
              className={`rounded-xl border py-2 text-xs font-bold transition ${
                covers === n
                  ? "border-[#D94E28] bg-[#D94E28] text-white"
                  : "border-border bg-background text-foreground hover:border-zinc-400 dark:hover:border-zinc-700"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Date */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5 text-[#D94E28]" />
          <span>Date</span>
        </label>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {dates.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setSelectedDate(d.value)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                selectedDate === d.value
                  ? "border-[#D94E28] bg-[#D94E28] text-white"
                  : "border-border bg-background text-foreground hover:border-zinc-400 dark:hover:border-zinc-700"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Créneaux horaires + Promos */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-[#D94E28]" />
            <span>Heure</span>
          </span>
          {selectedDiscount && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-3 w-3" />-{selectedDiscount}% sur l&apos;addition
            </span>
          )}
        </div>

        {loadingSlots ? (
          <div className="flex items-center justify-center py-6 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Recherche des tables…
          </div>
        ) : (
          <PromoSlotSelector
            slots={slots}
            promoSlots={promoSlots}
            selectedDate={selectedDate}
            covers={covers}
            selectedTime={selectedTime}
            onSelect={(time, promoSlotId, discount) => {
              setSelectedTime(time);
              setSelectedPromoId(promoSlotId);
              setSelectedDiscount(discount);
            }}
          />
        )}
      </div>

      {/* Coordonnées rapides */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="relative">
          <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Nom complet"
            aria-label="Nom complet"
            className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#D94E28] focus:outline-none"
          />
        </div>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="tel"
            required
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            placeholder="Téléphone (ex: 0550 12 34 56)"
            aria-label="Téléphone"
            className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#D94E28] focus:outline-none"
          />
        </div>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="email"
            value={guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
            placeholder="Email (optionnel)"
            aria-label="Email optionnel"
            className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#D94E28] focus:outline-none"
          />
        </div>
        <input
          type="text"
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          placeholder="Demande spéciale (terrasse, anniversaire, allergie…)"
          aria-label="Demande spéciale"
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-[#D94E28] focus:outline-none"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || !selectedTime}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D94E28] py-3 text-sm font-bold text-white transition hover:bg-[#c24320] active:scale-[0.98] disabled:opacity-50"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>Confirmer la table</span>
      </button>
    </form>
  );
}
