"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export interface TableAutoRedirectProps {
  customerId: string;
  pollIntervalMs?: number;
}

interface ActiveSessionResponse {
  activeSession: {
    id: string;
    restaurantId: string;
    tableId: string;
    status: "ACTIVE" | "COMPLETED";
  } | null;
}

/**
 * Composant d'écoute temps réel pour la bascule automatique vers le menu de table
 * dès que le restaurateur installe le client (TableSession ACTIVE).
 */
export function TableAutoRedirect({
  customerId,
  pollIntervalMs = 3000,
}: TableAutoRedirectProps) {
  const router = useRouter();
  const redirectedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!customerId) return;

    let isCancelled = false;

    const checkActiveSession = async () => {
      if (isCancelled || redirectedRef.current) return;
      try {
        const res = await fetch(
          `/api/table-session/active?customerId=${encodeURIComponent(customerId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as ActiveSessionResponse;
        if (
          data.activeSession &&
          data.activeSession.status === "ACTIVE" &&
          !redirectedRef.current
        ) {
          redirectedRef.current = true;
          router.push(
            `/r/${data.activeSession.restaurantId}/table/${data.activeSession.tableId}/menu`
          );
        }
      } catch {
        // Ignore transient network errors during polling
      }
    };

    void checkActiveSession();
    const timer = setInterval(() => {
      void checkActiveSession();
    }, pollIntervalMs);

    return () => {
      isCancelled = true;
      clearInterval(timer);
    };
  }, [customerId, pollIntervalMs, router]);

  return null;
}
