"use client";

import React from "react";
import { WifiOff, RefreshCw, CheckCircle2 } from "lucide-react";

interface NetworkStatusBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  justSynced: boolean;
}

export function NetworkStatusBanner({
  isOnline,
  pendingCount,
  isSyncing,
  justSynced,
}: NetworkStatusBannerProps) {
  if (!isOnline) {
    return (
      <div
        role="status"
        className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-600/95 px-4 py-1.5 text-xs font-extrabold text-white shadow-md backdrop-blur-sm"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>
          Connexion perdue — Mode hors-ligne actif ({pendingCount} action
          {pendingCount > 1 ? "s" : ""} en attente)
        </span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div
        role="status"
        className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-500/90 px-4 py-1.5 text-xs font-extrabold text-zinc-950"
      >
        <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
        <span>Synchronisation de {pendingCount} action(s) en cours…</span>
      </div>
    );
  }

  if (justSynced) {
    return (
      <div
        role="status"
        className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-emerald-600/95 px-4 py-1.5 text-xs font-extrabold text-white"
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Connexion rétablie — Synchronisation terminée</span>
      </div>
    );
  }

  return null;
}
