"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  Settings,
  Loader2,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
} from "lucide-react";
import {
  toggleClickAndCollectEnabled,
  toggleTakeawayPause,
} from "@/modules/pro/settings-actions";

interface ClickAndCollectQuickToggleProps {
  restaurantId: string;
  initialHasClickAndCollect: boolean;
  initialIsTakeawayPaused: boolean;
}

export function ClickAndCollectQuickToggle({
  restaurantId,
  initialHasClickAndCollect,
  initialIsTakeawayPaused,
}: ClickAndCollectQuickToggleProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [hasClickAndCollect, setHasClickAndCollect] = useState(
    initialHasClickAndCollect
  );
  const [isTakeawayPaused, setIsTakeawayPaused] = useState(
    initialIsTakeawayPaused
  );
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [prevInitialHasClickAndCollect, setPrevInitialHasClickAndCollect] =
    useState(initialHasClickAndCollect);
  const [prevInitialIsTakeawayPaused, setPrevInitialIsTakeawayPaused] =
    useState(initialIsTakeawayPaused);

  if (prevInitialHasClickAndCollect !== initialHasClickAndCollect) {
    setPrevInitialHasClickAndCollect(initialHasClickAndCollect);
    setHasClickAndCollect(initialHasClickAndCollect);
  }

  if (prevInitialIsTakeawayPaused !== initialIsTakeawayPaused) {
    setPrevInitialIsTakeawayPaused(initialIsTakeawayPaused);
    setIsTakeawayPaused(initialIsTakeawayPaused);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const showInCurrentRoute =
    pathname === "/pro" ||
    pathname === "/pro/pos" ||
    pathname === "/pro/kds";

  if (!showInCurrentRoute) {
    return null;
  }

  const handleEnable = () => {
    const prev = hasClickAndCollect;
    setHasClickAndCollect(true);
    startTransition(async () => {
      const res = await toggleClickAndCollectEnabled(restaurantId);
      if (res.success && typeof res.hasClickAndCollect === "boolean") {
        setHasClickAndCollect(res.hasClickAndCollect);
        setToast({
          type: "success",
          text: res.hasClickAndCollect
            ? "Click & Collect activé"
            : "Click & Collect désactivé",
        });
        router.refresh();
      } else {
        setHasClickAndCollect(prev);
        setToast({
          type: "error",
          text: res.error ?? "Impossible d'activer le Click & Collect",
        });
      }
    });
  };

  const handleTogglePause = () => {
    const prev = isTakeawayPaused;
    const nextOptimistic = !prev;
    setIsTakeawayPaused(nextOptimistic);
    startTransition(async () => {
      const res = await toggleTakeawayPause(restaurantId);
      if (res.success && typeof res.isTakeawayPaused === "boolean") {
        setIsTakeawayPaused(res.isTakeawayPaused);
        setToast({
          type: "success",
          text: res.isTakeawayPaused
            ? "Commandes à emporter mises en pause"
            : "Click & Collect repris",
        });
        router.refresh();
      } else {
        setIsTakeawayPaused(prev);
        setToast({
          type: "error",
          text: res.error ?? "Impossible de modifier le statut À emporter",
        });
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-2.5 shadow-xs">
      <div className="flex items-center gap-2 text-xs font-bold text-[var(--muted-foreground)]">
        <ShoppingBag className="h-4 w-4 text-[#F59E0B] shrink-0" />
        <span>Click &amp; Collect</span>
      </div>

      <div className="flex items-center gap-2">
        {!hasClickAndCollect ? (
          <button
            type="button"
            disabled={isPending}
            onClick={handleEnable}
            className="min-h-[38px] inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20 px-3.5 py-2 text-xs font-extrabold text-[#F59E0B] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShoppingBag className="h-3.5 w-3.5" />
            )}
            <span>Activer Click &amp; Collect</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={handleTogglePause}
              className={`min-h-[38px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer ${
                isTakeawayPaused
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
              }`}
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isTakeawayPaused ? (
                <PlayCircle className="h-3.5 w-3.5" />
              ) : (
                <PauseCircle className="h-3.5 w-3.5" />
              )}
              <span>
                {isTakeawayPaused
                  ? "À emporter : EN PAUSE"
                  : "À emporter : ACTIF"}
              </span>
            </button>

            <Link
              href="/pro/settings#click-and-collect"
              title="Paramètres Click & Collect"
              aria-label="Paramètres Click & Collect"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-[var(--muted-foreground)] hover:text-[#F59E0B] hover:border-[#F59E0B]/40 transition-colors"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-2xl ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-card text-emerald-300"
              : "border-rose-500/40 bg-card text-rose-300"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
