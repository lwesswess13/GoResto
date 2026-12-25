"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Volume2, VolumeX } from "lucide-react";

interface LiveSyncListenerProps {
  restaurantId: string;
  onNewBooking?: () => void;
}

export function LiveSyncListener({ restaurantId, onNewBooking }: LiveSyncListenerProps) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const lastSyncRef = useRef<string>(new Date().toISOString());
  const audioContextRef = useRef<AudioContext | null>(null);
  const onNewBookingRef = useRef(onNewBooking);

  useEffect(() => {
    onNewBookingRef.current = onNewBooking;
  }, [onNewBooking]);

  // Synthèse d'une sonnerie élégante (Bip type caisse / restaurant)
  const playAlertSound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.warn("Audio non débloqué par le navigateur", e);
    }
  }, [soundEnabled]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/pro/live-sync?restaurantId=${restaurantId}&since=${encodeURIComponent(lastSyncRef.current)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        lastSyncRef.current = data.serverTime;

        if (data.hasNew) {
          setUnreadCount((prev) => prev + data.bookings.length);
          playAlertSound();
          onNewBookingRef.current?.();
        }
      } catch (err) {
        console.error("Erreur polling sync", err);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [restaurantId, playAlertSound]);

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => setSoundEnabled(!soundEnabled)}
        title={soundEnabled ? "Couper le son" : "Activer la sonnerie"}
        className="p-2 text-xs rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--input-bg)] flex items-center gap-1.5"
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <VolumeX className="h-4 w-4 text-rose-500" />
        )}
        <span className="hidden sm:inline text-xs">
          {soundEnabled ? "Son activé" : "Muet"}
        </span>
      </button>

      <div className="relative">
        <button
          onClick={() => setUnreadCount(0)}
          className="p-2 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--input-bg)]"
        >
          <Bell className="h-4 w-4 text-[var(--foreground)]" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#D94E28] text-[10px] font-bold text-white animate-bounce">
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
