"use client";

import React from "react";
import { Bell, BellOff, Volume2 } from "lucide-react";

interface AlertSoundToggleProps {
  soundEnabled: boolean;
  audioUnlocked?: boolean;
  onToggle: () => void;
  onTestSound?: () => void;
}

export function AlertSoundToggle({
  soundEnabled,
  audioUnlocked = true,
  onToggle,
  onTestSound,
}: AlertSoundToggleProps) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={soundEnabled}
        title={
          soundEnabled
            ? "Alertes sonores actives (cliquer pour couper)"
            : "Activer le son des alertes cuisine & salle"
        }
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
          soundEnabled
            ? "border-amber-500/40 bg-amber-500/15 text-[#F59E0B] hover:bg-amber-500/25"
            : "border-border bg-card text-muted-foreground hover:text-foreground"
        }`}
      >
        {soundEnabled ? (
          <>
            <Bell className="h-3.5 w-3.5" />
            <span>Son ON</span>
            {!audioUnlocked && (
              <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300">
                Débloquer
              </span>
            )}
          </>
        ) : (
          <>
            <BellOff className="h-3.5 w-3.5" />
            <span>Son OFF</span>
          </>
        )}
      </button>

      {onTestSound && (
        <button
          type="button"
          onClick={onTestSound}
          title="Tester le son d'alerte"
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-card hover:bg-muted px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Tester</span>
        </button>
      )}
    </div>
  );
}
