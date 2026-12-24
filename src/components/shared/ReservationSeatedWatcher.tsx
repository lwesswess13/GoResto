"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReservationStatus } from "@prisma/client";
import { UtensilsCrossed, Armchair, Clock } from "lucide-react";

interface ReservationSeatedWatcherProps {
  referenceNumber: string;
  reservationId: string;
  initialStatus: ReservationStatus;
  initialMenuUrl: string;
  guestToken?: string;
}

export function ReservationSeatedWatcher({
  referenceNumber,
  reservationId,
  initialStatus,
  initialMenuUrl,
  guestToken,
}: ReservationSeatedWatcherProps) {
  const router = useRouter();
  const [status, setStatus] = useState<ReservationStatus>(initialStatus);
  const [menuUrl, setMenuUrl] = useState<string>(initialMenuUrl);

  useEffect(() => {
    if (status === "SEATED") {
      try {
        const key = `seated_redirected_${reservationId}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          router.push(menuUrl);
        }
      } catch {
        // Ignorer si sessionStorage indisponible
      }
      return;
    }

    if (status !== "PENDING" && status !== "CONFIRMED") {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const statusUrl = guestToken
          ? `/api/reservations/${encodeURIComponent(referenceNumber)}/status?token=${encodeURIComponent(guestToken)}`
          : `/api/reservations/${encodeURIComponent(referenceNumber)}/status`;
        const res = await fetch(statusUrl, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.menuUrl) setMenuUrl(data.menuUrl);
        if (data?.status && data.status !== status) {
          setStatus(data.status);
          router.refresh();
        }
      } catch {
        // Silencieux en cas de micro-coupure
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [status, referenceNumber, reservationId, menuUrl, guestToken, router]);

  if (status === "SEATED") {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-3 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          <Armchair className="h-3.5 w-3.5" />
          <span>Vous êtes installé à table (Assis à table)</span>
        </div>
        <p className="text-xs text-[#555555]">
          La carte du restaurant est débloquée pour votre table.
        </p>
        <Link
          href={menuUrl}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D94E28] to-[#F59E0B] hover:brightness-110 py-3.5 px-5 text-sm font-extrabold text-white shadow-md transition-all"
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Voir la carte / Commander</span>
        </Link>
      </div>
    );
  }

  if (status === "PENDING" || status === "CONFIRMED") {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-800">
        <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#D94E28]" />
        <div>
          <p className="font-bold">Commande à table en attente</p>
          <p className="text-[11px] opacity-85 mt-0.5">
            La carte et la commande à table s&apos;ouvriront automatiquement dès que l&apos;équipe vous aura installé à table.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
