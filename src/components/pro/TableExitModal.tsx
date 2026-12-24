"use client";

import { useState, useTransition } from "react";
import { updateReservationStatus } from "@/modules/pro/actions";
import { CheckCircle2, DollarSign, Loader2, X } from "lucide-react";

interface TableExitModalProps {
  reservationId: string;
  guestName: string;
  requireBillAmount: boolean;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function TableExitModal({
  reservationId,
  guestName,
  requireBillAmount,
  isOpen,
  onClose,
  onSuccess,
}: TableExitModalProps) {
  const [billAmount, setBillAmount] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = billAmount ? parseFloat(billAmount) : 0;

    if (requireBillAmount && (!parsedAmount || parsedAmount <= 0)) {
      setError("Le montant de l'addition est obligatoire pour libérer la table.");
      return;
    }

    startTransition(async () => {
      const res = await updateReservationStatus(reservationId, "COMPLETED", parsedAmount);
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || "Erreur lors de la validation");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-[var(--border)]">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">Libérer la table : {guestName}</h3>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 mb-4 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1">
              Montant total encaissé (DZD) {requireBillAmount && <span className="text-rose-500">*</span>}
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="50"
                placeholder="Ex: 4500"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                required={requireBillAmount}
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-zinc-50 dark:bg-zinc-800 text-sm font-bold text-[#242424] dark:text-white"
              />
              <span className="absolute right-3 top-2.5 text-xs font-bold text-zinc-400">DA</span>
            </div>
            {requireBillAmount && (
              <p className="text-[11px] text-zinc-500 mt-1">
                La politique du restaurant impose l&apos;enregistrement du chiffre pour le suivi financier.
              </p>
            )}
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--border)] hover:bg-zinc-100"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-[#D94E28] text-white hover:bg-[#B83D1B] flex items-center gap-1.5"
            >
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Valider le départ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
