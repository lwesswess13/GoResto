"use client";

import { useState, useTransition } from "react";
import { reviewPartnerApplication } from "@/modules/admin/actions";
import { Check, X, Loader2 } from "lucide-react";

interface AdminKYBActionsProps {
  restaurantId: string;
  restaurantName: string;
  currentStatus: string;
}

export function AdminKYBActions({
  restaurantId,
  restaurantName,
  currentStatus,
}: AdminKYBActionsProps) {
  const [isPending, startTransition] = useTransition();
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const handleApprove = () => {
    if (!confirm(`Valider officiellement le dossier de "${restaurantName}" et activer son accès ?`)) {
      return;
    }

    startTransition(async () => {
      const res = await reviewPartnerApplication(restaurantId, "APPROVE");
      if (!res.success) {
        alert(res.error || "Erreur lors de la validation");
      }
    });
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await reviewPartnerApplication(restaurantId, "REJECT", rejectionReason);
      if (res.success) {
        setShowRejectModal(false);
      } else {
        alert(res.error || "Erreur lors du rejet");
      }
    });
  };

  return (
    <>
      <div className="flex items-center gap-2">
        {currentStatus !== "ACTIVE" && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleApprove}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            <span>Approuver le dossier</span>
          </button>
        )}

        {currentStatus !== "SUSPENDED" && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setShowRejectModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            <span>Refuser</span>
          </button>
        )}
      </div>

      {/* Modal de saisie du motif de rejet */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[var(--foreground)]">
              Refuser la demande : {restaurantName}
            </h3>
            <form onSubmit={handleReject} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-[var(--foreground)]">
                  Motif de non-conformité
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ex: Document du registre de commerce illisible, numéro RC non correspondant..."
                  className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-[var(--foreground)] outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRejectModal(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--input-bg)] text-[var(--foreground)]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirmer le rejet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
