"use client";

import { useState, useTransition } from "react";
import { replyToReview } from "@/modules/reviews/actions";
import {
  MessageSquareReply,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface RestaurantOwnerReplyFormProps {
  reviewId: string;
  existingReply?: string | null;
}

export function RestaurantOwnerReplyForm({
  reviewId,
  existingReply,
}: RestaurantOwnerReplyFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [replyText, setReplyText] = useState(existingReply || "");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await replyToReview(reviewId, replyText);
      if (res.success) {
        setFeedback({
          type: "success",
          text: res.message || "Réponse enregistrée.",
        });
        setTimeout(() => {
          setIsOpen(false);
        }, 1000);
      } else {
        setFeedback({
          type: "error",
          text: res.error || "Erreur lors de l'envoi.",
        });
      }
    });
  };

  return (
    <div className="mt-3 pt-3 border-t border-dashed border-[var(--border)]">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D94E28] hover:underline cursor-pointer"
        >
          <MessageSquareReply className="h-3.5 w-3.5" />
          {existingReply
            ? "Modifier la réponse officielle du restaurant"
            : "Répondre publiquement en tant que gérant"}
        </button>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <label className="block text-xs font-bold text-[var(--foreground)]">
            Réponse officielle de la direction
          </label>

          {feedback && (
            <div
              className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <textarea
            rows={3}
            required
            minLength={5}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Remerciez votre client ou apportez une précision officielle..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[#D94E28]"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              disabled={isPending}
              className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-1.5 rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Publier la réponse
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
