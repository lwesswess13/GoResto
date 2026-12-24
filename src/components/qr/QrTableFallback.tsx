"use client";

import React, { useState } from "react";
import Link from "next/link";
import { UtensilsCrossed, Bell, KeyRound, CheckCircle2 } from "lucide-react";

export function QrTableFallback() {
  const [pinInput, setPinInput] = useState("");
  const [called, setCalled] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 sm:p-8 text-center space-y-6 shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F59E0B]/15 text-[#F59E0B]">
          <UtensilsCrossed className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl font-black">Table indisponible ou QR expiré</h1>
          <p className="text-xs text-muted-foreground">
            Ce QR code n&apos;est plus actif ou la table est fermée pour le moment. Vous pouvez appeler un serveur ou saisir le code de table fourni par l&apos;équipe.
          </p>
        </div>

        <div className="space-y-2 text-left">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Code PIN de la table (4 chiffres)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="Ex: 4820"
                className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2.5 text-sm font-mono tracking-widest text-white"
              />
              <KeyRound className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
            </div>
            <button
              type="button"
              onClick={() => setCalled(true)}
              className="rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-4 py-2.5 text-xs font-extrabold text-[#F59E0B]"
            >
              Valider
            </button>
          </div>
        </div>

        {called ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-300 flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>Demande transmise. Un serveur arrive à votre table.</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCalled(true)}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            Appeler le serveur
          </button>
        )}

        <Link
          href="/restaurants"
          className="block text-xs font-semibold text-muted-foreground hover:text-[#F59E0B]"
        >
          Découvrir les restaurants GoResto
        </Link>
      </div>
    </div>
  );
}
