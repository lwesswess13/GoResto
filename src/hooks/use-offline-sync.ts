"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getPendingOfflineMutations,
  OfflineMutation,
  removeOfflineMutation,
} from "@/lib/offline-queue";
import { updateOrderItemStatus } from "@/modules/pos/actions";

export interface OfflineSyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  justSynced: boolean;
  syncNow: () => Promise<void>;
}

async function replayMutation(mutation: OfflineMutation): Promise<boolean> {
  try {
    if (mutation.type === "UPDATE_ITEM_STATUS") {
      const { itemId, status } = mutation.payload as {
        itemId: string;
        status: "QUEUED" | "COOKING" | "READY" | "SERVED";
      };
      const res = await updateOrderItemStatus(itemId, status);
      return res.success;
    }
    return true;
  } catch {
    return false;
  }
}

export function useOfflineSync(
  restaurantId: string,
  onSynced?: () => void
): OfflineSyncState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [justSynced, setJustSynced] = useState<boolean>(false);

  const retryAttemptRef = useRef(0);
  const syncingRef = useRef(false);
  const syncNowRef = useRef<() => Promise<void>>(async () => {});

  const syncNow = useCallback(async () => {
    if (
      !restaurantId ||
      syncingRef.current ||
      (typeof navigator !== "undefined" && !navigator.onLine)
    ) {
      return;
    }

    const queue = await getPendingOfflineMutations(restaurantId);
    setPendingCount(queue.length);
    if (queue.length === 0) return;

    syncingRef.current = true;
    setIsSyncing(true);

    let hadFailure = false;
    for (const mut of queue) {
      const ok = await replayMutation(mut);
      if (ok) {
        await removeOfflineMutation(mut.clientMutationId);
      } else {
        hadFailure = true;
        break;
      }
    }

    const remaining = await getPendingOfflineMutations(restaurantId);
    setPendingCount(remaining.length);
    setIsSyncing(false);
    syncingRef.current = false;

    if (!hadFailure && remaining.length === 0) {
      retryAttemptRef.current = 0;
      setJustSynced(true);
      onSynced?.();
      setTimeout(() => setJustSynced(false), 4000);
    } else if (hadFailure) {
      // Backoff exponentiel (1s, 2s, 4s, 8s, max 30s)
      const attempt = Math.min(5, retryAttemptRef.current + 1);
      retryAttemptRef.current = attempt;
      const delayMs = Math.min(30_000, 1000 * Math.pow(2, attempt - 1));
      setTimeout(() => {
        void syncNowRef.current();
      }, delayMs);
    }
  }, [restaurantId, onSynced]);

  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  useEffect(() => {
    let active = true;
    if (restaurantId) {
      void getPendingOfflineMutations(restaurantId).then((rows) => {
        if (active) setPendingCount(rows.length);
      });
    }
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [restaurantId, syncNow]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    justSynced,
    syncNow,
  };
}
