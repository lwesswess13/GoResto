"use client";

import { useTransition } from "react";
import { RestaurantStatus } from "@prisma/client";
import { updateRestaurantStatus } from "@/modules/admin/actions";
import { Check, Ban, Clock, Loader2 } from "lucide-react";

interface AdminRestaurantStatusButtonProps {
  restaurantId: string;
  currentStatus: RestaurantStatus;
}

export function AdminRestaurantStatusButton({
  restaurantId,
  currentStatus,
}: AdminRestaurantStatusButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleStatusChange = (newStatus: RestaurantStatus) => {
    if (newStatus === currentStatus || isPending) return;

    startTransition(async () => {
      const result = await updateRestaurantStatus(restaurantId, newStatus);
      if (!result.success) {
        alert(result.error ?? "Erreur lors du changement de statut");
      }
    });
  };

  return (
    <div className="flex items-center gap-1.5 bg-[#F9FAFB] border border-[#E5E7EB] p-1 rounded-xl">
      {currentStatus !== "ACTIVE" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("ACTIVE")}
          title="Valider et activer sur le catalogue"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          <span>Valider</span>
        </button>
      )}

      {currentStatus !== "SUSPENDED" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("SUSPENDED")}
          title="Suspendre l'établissement"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Ban className="h-3 w-3" />
          )}
          <span>Suspendre</span>
        </button>
      )}

      {currentStatus !== "PENDING_REVIEW" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("PENDING_REVIEW")}
          title="Remettre en attente d'examen"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500 text-white hover:bg-amber-600 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          <span>En attente</span>
        </button>
      )}
    </div>
  );
}
