"use client";

import { useState, useTransition } from "react";
import { ReservationStatus } from "@prisma/client";
import { Search, Loader2, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  lookupReservationByReferenceAction,
  adminUpdateReservationByReferenceAction,
  type SupportReservationDossier,
} from "@/modules/admin/reservation-support-actions";
import { formatDZD } from "@/lib/algeria-formatters";

const STATUS_OPTIONS: Array<{ value: ReservationStatus; label: string }> = [
  { value: "PENDING", label: "En attente (PENDING)" },
  { value: "CONFIRMED", label: "Confirmée (CONFIRMED)" },
  { value: "SEATED", label: "À table (SEATED)" },
  { value: "COMPLETED", label: "Terminée (COMPLETED)" },
  { value: "NO_SHOW", label: "No-Show (NO_SHOW)" },
  { value: "CANCELLED_BY_CUSTOMER", label: "Annulée Client" },
  { value: "CANCELLED_BY_RESTAURANT", label: "Annulée Restaurant" },
  { value: "REJECTED", label: "Refusée (REJECTED)" },
];

export function AdminReservationLookup() {
  const [query, setQuery] = useState("");
  const [dossier, setDossier] = useState<SupportReservationDossier | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<ReservationStatus>("CONFIRMED");
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await lookupReservationByReferenceAction(query);
      if (!res.success || !res.data) {
        setDossier(null);
        setFeedback({ type: "err", msg: res.error ?? "Réservation introuvable." });
        return;
      }
      setDossier(res.data);
      setSelectedStatus(res.data.status);
      setNotes(res.data.specialRequests ?? "");
    });
  };

  const handleUpdate = () => {
    if (!dossier) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await adminUpdateReservationByReferenceAction({
        reservationId: dossier.id,
        status: selectedStatus,
        specialRequests: notes,
      });
      if (!res.success) {
        setFeedback({ type: "err", msg: res.error ?? "Erreur de mise à jour." });
        return;
      }
      setDossier({ ...dossier, status: selectedStatus, specialRequests: notes || null });
      setFeedback({ type: "ok", msg: res.message ?? "Réservation mise à jour." });
    });
  };

  return (
    <section className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-foreground">
            Support &amp; Gestion par N° de Réservation
          </h2>
          <p className="text-xs text-muted-foreground">
            Retrouvez et résolvez n&apos;importe quel incident uniquement à partir du numéro unique (ex: GR-8F2K9P).
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: GR-8F2K9P"
              className="pl-8 pr-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground font-mono outline-none focus:border-[#D94E28]"
            />
          </div>
          <button
            type="submit"
            disabled={isPending || !query.trim()}
            className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-foreground text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Rechercher"}
          </button>
        </form>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
              : "bg-rose-500/10 text-rose-400 border-rose-500/20"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {dossier && (
        <div className="p-4 rounded-xl bg-background border border-border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#D94E28]/20 text-[#D94E28] font-mono font-extrabold text-xs">
                  {dossier.referenceNumber}
                </span>
                <span className="text-sm font-bold text-foreground">
                  {dossier.guestName} ({dossier.covers} pers.)
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {dossier.restaurantName} • {new Date(dossier.date).toLocaleDateString("fr-DZ")} à{" "}
                {dossier.time} • Tél : {dossier.guestPhone}
                {dossier.tableName ? ` • Table : ${dossier.tableName}` : ""}
              </p>
            </div>

            <Link
              href={`/reservation/${dossier.referenceNumber}/pass`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-bold text-foreground"
            >
              <span>Voir Pass Client</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] text-muted-foreground mb-1">Statut</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as ReservationStatus)}
                className="w-full px-3 py-2 rounded-xl bg-card border border-border text-foreground text-xs"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] text-muted-foreground mb-1">
                Demande / Note de résolution support
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-card border border-border text-foreground text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-muted-foreground">
              {dossier.billAmountDZD
                ? `Addition enregistrée : ${formatDZD(dossier.billAmountDZD)}`
                : "Aucune addition clôturée"}
              {dossier.orders.length > 0 &&
                ` • ${dossier.orders.length} commande(s) POS`}
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={handleUpdate}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {isPending ? "Enregistrement..." : "Appliquer la résolution"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
