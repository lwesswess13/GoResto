"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LiveAlertKind =
  | "QR_ORDER_RECEIVED"
  | "TAKEAWAY_ORDER_RECEIVED"
  | "WAITER_CALLED"
  | "BILL_REQUESTED";

export interface LiveAlertToast {
  id: string;
  kind: LiveAlertKind;
  tableId: string;
  tableName: string;
  orderId?: string;
  message: string;
  createdAt: number;
}

const STORAGE_KEY = "goresto_kds_sound_enabled";

export function useKdsAlerts(restaurantId: string) {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === "true";
  });
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [tableAlerts, setTableAlerts] = useState<
    Record<string, LiveAlertToast>
  >({});
  const [newQrOrderIds, setNewQrOrderIds] = useState<Record<string, boolean>>(
    {}
  );
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<
    Record<string, boolean>
  >({});
  const [toasts, setToasts] = useState<LiveAlertToast[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedSeenRef = useRef<boolean>(false);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    setAudioUnlocked(true);
    return audioCtxRef.current;
  }, []);

  // Débloquer l'AudioContext dès la première interaction utilisateur sur l'écran
  useEffect(() => {
    if (typeof window === "undefined") return;
    const unlock = () => {
      ensureAudioContext();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [ensureAudioContext]);

  const playAlertChime = useCallback(
    (kind: LiveAlertKind, forcePlay = false) => {
      if (!soundEnabled && !forcePlay) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const playTone = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      if (kind === "TAKEAWAY_ORDER_RECEIVED") {
        // Double carillon distinct Click & Collect (G5 -> C6)
        playTone(783.99, now, 0.16);
        playTone(1046.5, now + 0.15, 0.28);
      } else if (kind === "QR_ORDER_RECEIVED") {
        // Double carillon doux sur place (E5 -> A5)
        playTone(659.25, now, 0.18);
        playTone(880.0, now + 0.16, 0.28);
      } else {
        // Bip court et distinct pour appel serveur / demande d'addition
        playTone(587.33, now, 0.16);
      }
    },
    [soundEnabled, ensureAudioContext]
  );

  const testSound = useCallback(() => {
    ensureAudioContext();
    playAlertChime("QR_ORDER_RECEIVED", true);
  }, [ensureAudioContext, playAlertChime]);

  const highlightOrderTemporarily = useCallback((orderId: string) => {
    setHighlightedOrderIds((prev) => ({ ...prev, [orderId]: true }));
    setTimeout(() => {
      setHighlightedOrderIds((prev) => {
        if (!prev[orderId]) return prev;
        const copy = { ...prev };
        delete copy[orderId];
        return copy;
      });
    }, 7000);
  }, []);

  const registerOrders = useCallback(
    (orders: { id: string; orderType: string }[]) => {
      if (!initializedSeenRef.current) {
        for (const o of orders) {
          seenOrderIdsRef.current.add(o.id);
        }
        initializedSeenRef.current = true;
        return;
      }

      let playedDineIn = false;
      let playedTakeaway = false;

      for (const o of orders) {
        if (!seenOrderIdsRef.current.has(o.id)) {
          seenOrderIdsRef.current.add(o.id);
          highlightOrderTemporarily(o.id);
          if (o.orderType === "TAKEAWAY") {
            if (!playedTakeaway) {
              playAlertChime("TAKEAWAY_ORDER_RECEIVED");
              playedTakeaway = true;
            }
          } else if (!playedDineIn) {
            playAlertChime("QR_ORDER_RECEIVED");
            playedDineIn = true;
          }
        }
      }
    },
    [highlightOrderTemporarily, playAlertChime]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      }
      if (next) {
        ensureAudioContext();
      }
      return next;
    });
  }, [ensureAudioContext]);

  const acknowledgeTableAlert = useCallback((tableId: string) => {
    setTableAlerts((prev) => {
      const copy = { ...prev };
      delete copy[tableId];
      return copy;
    });
  }, []);

  const acknowledgeOrderAlert = useCallback((orderId: string) => {
    setNewQrOrderIds((prev) => {
      const copy = { ...prev };
      delete copy[orderId];
      return copy;
    });
    setHighlightedOrderIds((prev) => {
      const copy = { ...prev };
      delete copy[orderId];
      return copy;
    });
  }, []);

  const dismissToast = useCallback((toastId: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  useEffect(() => {
    if (!restaurantId || typeof window === "undefined") return;

    const es = new EventSource(
      `/api/pro/realtime?restaurantId=${encodeURIComponent(restaurantId)}`
    );

    const handleEvent = (raw: string) => {
      try {
        const msg = JSON.parse(raw) as {
          id: string;
          eventType: string;
          payload: Record<string, unknown>;
        };

        if (
          msg.eventType !== "QR_ORDER_RECEIVED" &&
          msg.eventType !== "WAITER_CALLED" &&
          msg.eventType !== "BILL_REQUESTED"
        ) {
          return;
        }

        const kind = msg.eventType as LiveAlertKind;
        const tableId = String(msg.payload?.tableId ?? "");
        const tableName = String(msg.payload?.tableName ?? "Table");
        const orderId = msg.payload?.orderId
          ? String(msg.payload.orderId)
          : undefined;
        const itemCount = Number(msg.payload?.itemCount ?? 0);
        const paymentPref = String(msg.payload?.paymentPreference ?? "CASH");

        const message =
          kind === "QR_ORDER_RECEIVED"
            ? `Table ${tableName} — Nouvelle commande QR (${itemCount} article${itemCount > 1 ? "s" : ""})`
            : kind === "WAITER_CALLED"
              ? `Table ${tableName} — Appel serveur`
              : `Table ${tableName} — Addition demandée (${paymentPref === "CARD" ? "Carte" : "Espèces"})`;

        const toast: LiveAlertToast = {
          id: msg.id || `${Date.now()}`,
          kind,
          tableId,
          tableName,
          orderId,
          message,
          createdAt: Date.now(),
        };

        playAlertChime(kind);

        if (tableId) {
          setTableAlerts((prev) => ({ ...prev, [tableId]: toast }));
        }
        if (orderId && kind === "QR_ORDER_RECEIVED") {
          setNewQrOrderIds((prev) => ({ ...prev, [orderId]: true }));
        }

        setToasts((prev) => [toast, ...prev].slice(0, 4));
      } catch {
        // Ignorer paquets malformés
      }
    };

    es.onmessage = (evt) => handleEvent(evt.data);
    return () => {
      es.close();
    };
  }, [restaurantId, playAlertChime]);

  return {
    soundEnabled,
    audioUnlocked,
    toggleSound,
    testSound,
    registerOrders,
    tableAlerts,
    newQrOrderIds,
    highlightedOrderIds,
    toasts,
    acknowledgeTableAlert,
    acknowledgeOrderAlert,
    dismissToast,
  };
}
