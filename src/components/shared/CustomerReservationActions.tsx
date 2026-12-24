"use client";

import { useState, useTransition } from "react";
import {
  cancelCustomerReservationAction,
  updateCustomerReservationAction,
} from "@/modules/reservations/actions";
import { Loader2, Pencil, X } from "lucide-react";

interface CustomerReservationActionsProps {
  reservationId: string;
  initialCovers: number;
  initialSpecialRequests: string | null;
}

export function CustomerReservationActions({
  reservationId,
  initialCovers,
  initialSpecialRequests,
}: CustomerReservationActionsProps) {
  const [editing, setEditing] = useState(false);
  const [covers, setCovers] = useState(initialCovers);
  const [note, setNote] = useState(initialSpecialRequests ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCancel = () => {
    setError(null);
    startTransition(async () => {
      const res = await cancelCustomerReservationAction(reservationId);
      if (!res.success) {
        setError(res.error || "Annulation impossible.");
      }
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await updateCustomerReservationAction({
        reservationId,
        covers,
        specialRequests: note,
      });
      if (res.success) {
        setEditing(false);
      } else {
        setError(res.error || "Modification impossible.");
      }
    });
  };

  return (
    <div className="space-y-2 w-full md:w-auto">
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold transition-colors cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
          Modifier
        </button>
        <button
          type="button"
          onClick={handleCancel}
          disabled={isPending}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
          Annuler
        </button>
      </div>

      {error && <p className="text-[11px] text-rose-500 font-medium">{error}</p>}

      {editing && (
        <form
          onSubmit={handleSave}
          className="p-3 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] space-y-2.5 text-xs mt-2"
        >
          <div className="flex items-center justify-between gap-2">
            <label className="font-semibold text-[var(--muted-foreground)]">Couverts</label>
            <select
              value={covers}
              onChange={(e) => setCovers(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] font-bold"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  {n} pers.
                </option>
              ))}
            </select>
          </div>
          <div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note pour le restaurant..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--muted-foreground)]"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-3 py-1 rounded-lg bg-[#D94E28] text-white text-[11px] font-bold"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
