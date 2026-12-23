"use client";

import { useTransition } from "react";
import { ReviewStatus } from "@prisma/client";
import { moderateReview } from "@/modules/admin/actions";
import { Check, X, Clock, Loader2 } from "lucide-react";

interface AdminReviewStatusButtonProps {
  reviewId: string;
  currentStatus: ReviewStatus;
}

export function AdminReviewStatusButton({
  reviewId,
  currentStatus,
}: AdminReviewStatusButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleStatusChange = (newStatus: ReviewStatus) => {
    if (newStatus === currentStatus || isPending) return;

    startTransition(async () => {
      const result = await moderateReview(reviewId, newStatus);
      if (!result.success) {
        alert(result.error ?? "Erreur lors de la modération de l'avis");
      }
    });
  };

  return (
    <div className="flex items-center gap-1.5 bg-[#F9FAFB] border border-[#E5E7EB] p-1 rounded-xl">
      {currentStatus !== "PUBLISHED" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("PUBLISHED")}
          title="Approuver et publier l'avis"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          <span>Approuver</span>
        </button>
      )}

      {currentStatus !== "FLAGGED" && currentStatus !== "ARCHIVED" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("FLAGGED")}
          title="Signaler ou masquer cet avis"
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <X className="h-3 w-3" />
          )}
          <span>Rejeter</span>
        </button>
      )}

      {currentStatus !== "PENDING_MODERATION" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatusChange("PENDING_MODERATION")}
          title="Remettre en attente de vérification"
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
