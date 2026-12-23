"use client";

import { useState, useTransition } from "react";
import { ReservationStatus } from "@prisma/client";
import { updateReservationStatus } from "@/modules/pro/actions";
import { TableExitModal } from "@/components/pro/TableExitModal";
import {
  Check,
  X,
  Armchair,
  LogOut,
  AlertTriangle,
  Loader2
} from "lucide-react";

interface LiveStatusButtonProps {
  reservationId: string;
  initialStatus: ReservationStatus;
  guestName?: string;
  requireBillAmount?: boolean;
}

export function LiveStatusButton({
  reservationId,
  initialStatus,
  guestName = "Client",
  requireBillAmount = false,
}: LiveStatusButtonProps) {
  const [status, setStatus] = useState<ReservationStatus>(initialStatus);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleStatusChange = (newStatus: ReservationStatus) => {
    // Si on veut libérer la table (COMPLETED), on ouvre la modale de saisie du montant
    if (newStatus === "COMPLETED") {
      setIsModalOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await updateReservationStatus(reservationId, newStatus);
      if (res.success) {
        setStatus(newStatus);
      } else {
        alert(res.error || "Erreur lors du changement de statut");
      }
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {/* PENDING : Accepter ou Refuser */}
        {status === "PENDING" && (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStatusChange("CONFIRMED")}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 transition-colors"
            >
              {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
              Confirmer
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStatusChange("REJECTED")}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 transition-colors"
            >
              <X className="h-3 w-3" />
              Refuser
            </button>
          </>
        )}

        {/* CONFIRMED : Installer ou No-Show */}
        {status === "CONFIRMED" && (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStatusChange("SEATED")}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 transition-colors"
            >
              {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Armchair className="h-3 w-3" />}
              Installer à table
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleStatusChange("NO_SHOW")}
              className="px-2 py-1 rounded-lg bg-[var(--input-bg)] hover:bg-rose-500/10 hover:text-rose-600 border border-[var(--border)] text-[var(--muted-foreground)] text-xs font-semibold flex items-center gap-1 transition-colors"
            >
              <AlertTriangle className="h-3 w-3" />
              No-show
            </button>
          </>
        )}

        {/* SEATED : Libérer la table (Ouvre la modale de montant) */}
        {status === "SEATED" && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleStatusChange("COMPLETED")}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
          >
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
            Libérer la table
          </button>
        )}

        {/* Terminé / Annulé */}
        {status === "COMPLETED" && (
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-500/20">
            ✓ Table libérée
          </span>
        )}

        {status === "NO_SHOW" && (
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold border border-rose-500/20">
            Client absent (No-show)
          </span>
        )}

        {status === "REJECTED" && (
          <span className="px-2.5 py-1 rounded-lg bg-zinc-500/10 text-zinc-500 text-xs font-bold">
            Refusée
          </span>
        )}
      </div>

      {/* Modale de saisie du montant de l'addition */}
      <TableExitModal
        reservationId={reservationId}
        guestName={guestName}
        requireBillAmount={requireBillAmount}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setStatus("COMPLETED");
          window.location.reload();
        }}
      />
    </>
  );
}
