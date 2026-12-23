"use client";

import React, { useState } from "react";
import { Delete, KeyRound, Loader2, X } from "lucide-react";
import { verifyMemberPinAction } from "@/modules/pos/actions";

interface PinQuickSwitchModalProps {
  isOpen: boolean;
  restaurantId: string;
  onSuccess: (member: { id: string; name: string; role: string }) => void;
  onClose: () => void;
}

export function PinQuickSwitchModal({
  isOpen,
  restaurantId,
  onSuccess,
  onClose,
}: PinQuickSwitchModalProps) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const submitPin = async (candidate: string) => {
    setLoading(true);
    setError(null);
    const res = await verifyMemberPinAction(restaurantId, candidate);
    setLoading(false);

    if (!res.success || !res.member) {
      setError(res.error ?? "Code PIN incorrect.");
      setPin("");
      return;
    }

    setPin("");
    onSuccess(res.member);
    onClose();
  };

  const handleDigit = (d: string) => {
    if (loading || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Connexion rapide serveur par PIN"
    >
      <div className="w-full max-w-xs rounded-3xl border border-white/10 bg-[#1A1715] p-5 text-[#F6F2EB] shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#F59E0B]" />
            <h3 className="text-sm font-black">Switch Serveur (PIN)</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin("");
              setError(null);
              onClose();
            }}
            className="rounded-full p-1.5 text-[#A8A095] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 points PIN */}
        <div className="flex items-center justify-center gap-3 py-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-4 w-4 rounded-full border transition-all ${
                i < pin.length
                  ? "bg-[#F59E0B] border-[#F59E0B] scale-110"
                  : "border-white/25 bg-[#12100E]"
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-center text-xs font-bold text-rose-400">{error}</p>
        )}

        {/* Pavé numérique géant tactile */}
        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="min-h-[56px] rounded-2xl border border-white/10 bg-[#12100E] hover:bg-white/10 active:scale-95 text-xl font-black transition cursor-pointer"
            >
              {d}
            </button>
          ))}

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setPin("");
              setError(null);
            }}
            className="min-h-[56px] rounded-2xl border border-white/10 bg-[#12100E] hover:bg-white/10 text-xs font-extrabold text-[#A8A095] cursor-pointer"
          >
            Effacer
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit("0")}
            className="min-h-[56px] rounded-2xl border border-white/10 bg-[#12100E] hover:bg-white/10 active:scale-95 text-xl font-black transition cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            disabled={loading || pin.length === 0}
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="min-h-[56px] rounded-2xl border border-white/10 bg-[#12100E] hover:bg-white/10 flex items-center justify-center text-[#A8A095] cursor-pointer disabled:opacity-40"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#F59E0B]" />
            ) : (
              <Delete className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
