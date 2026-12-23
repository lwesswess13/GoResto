"use client";

import { useState, useTransition } from "react";
import { createWalkInReservationAction } from "@/modules/pro/actions";
import { Plus, X, Loader2 } from "lucide-react";

interface WalkInReservationModalProps {
  restaurantId: string;
  currentDateStr: string;
  tables: { id: string; name: string; maxCovers: number }[];
  buttonLabel?: string;
}

export function WalkInReservationModal({
  restaurantId,
  currentDateStr,
  tables,
  buttonLabel = "Réservation / Walk-in",
}: WalkInReservationModalProps) {
  const [open, setOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [covers, setCovers] = useState(2);
  const [time, setTime] = useState(() => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = now.getMinutes() < 30 ? "00" : "30";
    return `${hh}:${mm}`;
  });
  const [tableId, setTableId] = useState("");
  const [seatImmediately, setSeatImmediately] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createWalkInReservationAction({
        restaurantId,
        guestName: guestName || "Client sur place",
        guestPhone,
        covers,
        dateStr: currentDateStr,
        time,
        tableId: tableId || null,
        seatImmediately,
      });
      if (res.success) {
        setOpen(false);
        setGuestName("");
        setGuestPhone("");
        setTableId("");
      } else {
        setError(res.error || "Erreur lors de l'enregistrement.");
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] px-4 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
      >
        <Plus className="h-4 w-4" />
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="text-base font-bold">Nouvelle table / Walk-in</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg hover:bg-[var(--muted)] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nom du client</label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Client sur place"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="0550..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Couverts</label>
                  <select
                    value={covers}
                    onChange={(e) => setCovers(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] tabular-nums"
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} pers.
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Heure</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Table</label>
                  <select
                    value={tableId}
                    onChange={(e) => setTableId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--input-bg)]"
                  >
                    <option value="">Attribution auto</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.maxCovers} p.)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seatImmediately}
                  onChange={(e) => setSeatImmediately(e.target.checked)}
                />
                <span className="font-semibold">Installer immédiatement (statut Arrivé)</span>
              </label>

              <button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[44px] rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Enregistrer
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
