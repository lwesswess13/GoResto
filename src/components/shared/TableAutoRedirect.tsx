"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

export interface TableAutoRedirectProps {
  customerId?: string;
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

const EXCLUDED_PREFIXES = [
  "/pro",
  "/admin",
  "/login",
  "/register",
  "/embed",
  "/t/",
];

/**
 * Composant d'écoute temps réel pour la bascule automatique vers le menu de table
 * dès que le restaurateur installe le client (TableSession ACTIVE ou réservation SEATED).
 */
export function TableAutoRedirect({
  customerId: propCustomerId,
  pollIntervalMs = 4000,
}: TableAutoRedirectProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const customerId = propCustomerId ?? session?.user?.id ?? "";
  const redirectedTargetRef = useRef<string | null>(null);

  useEffect(() => {
    if (!customerId) return;
    if (
      pathname &&
      (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
        /^\/r\/[^/]+\/table\/[^/]+\/menu/.test(pathname))
    ) {
      return;
    }

    let isCancelled = false;

    const checkActiveSession = async () => {
      if (isCancelled) return;
      try {
        const res = await fetch(
          `/api/table-session/active?customerId=${encodeURIComponent(customerId)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as ActiveSessionResponse;
        if (data.activeSession && data.activeSession.status === "ACTIVE") {
          const targetUrl = `/r/${data.activeSession.restaurantId}/table/${data.activeSession.tableId}/menu`;
          if (pathname !== targetUrl && redirectedTargetRef.current !== targetUrl) {
            redirectedTargetRef.current = targetUrl;
            router.push(targetUrl);
          }
        } else {
          redirectedTargetRef.current = null;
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
  }, [customerId, pathname, pollIntervalMs, router]);

  return null;
}
