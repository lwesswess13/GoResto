"use client";

import React from "react";
import { PaymentMethod } from "@prisma/client";
import { Banknote, CreditCard, QrCode, X } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";

interface PaymentMethodModalProps {
  isOpen: boolean;
  amountDZD?: number;
  label?: string;
  isPending?: boolean;
  onSelect: (method: PaymentMethod) => void;
  onClose: () => void;
}

export function PaymentMethodModal({
  isOpen,
  amountDZD,
  label,
  isPending = false,
  onSelect,
  onClose,
}: PaymentMethodModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choisir le moyen de paiement"
    >
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-5 text-foreground shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-black">Moyen de paiement</h3>
            {label && (
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            )}
            {typeof amountDZD === "number" && amountDZD > 0 && (
              <p className="text-lg font-black text-[#F59E0B] font-mono mt-1">
                {formatDZD(amountDZD)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            disabled={isPending}
            onClick={() => onSelect("CASH")}
            className="w-full py-3.5 px-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-extrabold text-sm flex items-center justify-between transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Banknote className="h-5 w-5" />
              Espèces (Cash)
            </span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => onSelect("EDAHABIA_CIB")}
            className="w-full py-3.5 px-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-extrabold text-sm flex items-center justify-between transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <CreditCard className="h-5 w-5" />
              Carte CIB / Edahabia
            </span>
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => onSelect("QR_CODE")}
            className="w-full py-3.5 px-4 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20 text-[#F59E0B] font-extrabold text-sm flex items-center justify-between transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <QrCode className="h-5 w-5" />
              Paiement QR Code
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
