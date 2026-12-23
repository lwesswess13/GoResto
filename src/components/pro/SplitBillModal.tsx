"use client";

import React, { useMemo, useState } from "react";
import { X, Users, ListChecks, Banknote, CreditCard, Coins, Loader2 } from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";
import { splitEqually } from "@/lib/split-bill";
import { recordPaymentAtomic } from "@/modules/pos/split-payment-actions";

export interface SplitBillItemRow {
  id: string;
  name: string;
  quantity: number;
  paidQuantity: number;
  unitPriceDZD: number;
}

interface SplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantId: string;
  orderId: string;
  tableName: string;
  totalAmountDZD: number;
  alreadyPaidDZD: number;
  items: SplitBillItemRow[];
  onSuccess: (isFullyPaid: boolean) => void;
}

type SplitMode = "EQUAL" | "BY_ITEM" | "CUSTOM";
type PayMethod = "CASH" | "CIB" | "EDAHABIA" | "GOPOINTS";

export function SplitBillModal({
  isOpen,
  onClose,
  restaurantId,
  orderId,
  tableName,
  totalAmountDZD,
  alreadyPaidDZD,
  items,
  onSuccess,
}: SplitBillModalProps) {
  const remainingDZD = Math.max(0, totalAmountDZD - alreadyPaidDZD);

  const [mode, setMode] = useState<SplitMode>("EQUAL");
  const [splitPeople, setSplitPeople] = useState(2);
  const [selectedItemQty, setSelectedItemQty] = useState<Record<string, number>>({});
  const [customAmount, setCustomAmount] = useState(String(remainingDZD));
  const [method, setMethod] = useState<PayMethod>("CASH");
  const [tipDZD, setTipDZD] = useState(0);
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const equalShares = useMemo(
    () => splitEqually(remainingDZD, splitPeople),
    [remainingDZD, splitPeople]
  );

  const byItemTotal = useMemo(() => {
    return items.reduce((sum, it) => {
      const qty = selectedItemQty[it.id] ?? 0;
      return sum + qty * it.unitPriceDZD;
    }, 0);
  }, [items, selectedItemQty]);

  if (!isOpen) return null;

  const amountToPay =
    mode === "EQUAL"
      ? equalShares[0] ?? remainingDZD
      : mode === "BY_ITEM"
        ? Math.min(remainingDZD, byItemTotal)
        : Math.min(remainingDZD, Math.max(0, parseInt(customAmount || "0", 10) || 0));

  const cashReceivedNum = parseInt(cashReceived || "0", 10) || 0;
  const dueWithTip = amountToPay + tipDZD;
  const changeGivenDZD =
    method === "CASH" && cashReceivedNum > dueWithTip
      ? cashReceivedNum - dueWithTip
      : 0;

  const handlePay = async () => {
    if (amountToPay <= 0) {
      setError("Sélectionnez un montant supérieur à 0 DA.");
      return;
    }
    setSubmitting(true);
    setError(null);

    const itemPayments =
      mode === "BY_ITEM"
        ? Object.entries(selectedItemQty)
            .filter(([, q]) => q > 0)
            .map(([orderItemId, quantity]) => ({ orderItemId, quantity }))
        : undefined;

    const res = await recordPaymentAtomic({
      restaurantId,
      orderId,
      amountDZD: amountToPay,
      tipDZD,
      method,
      cashReceivedDZD:
        method === "CASH" && cashReceivedNum > 0 ? cashReceivedNum : undefined,
      itemPayments,
      clientMutationId:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
    });

    setSubmitting(false);
    if (res.success) {
      onSuccess(Boolean(res.isFullyPaid));
      if (res.isFullyPaid) onClose();
    } else {
      setError(res.error ?? "Erreur lors de l'encaissement.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Encaissement Table ${tableName}`}
    >
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#1A1715] p-5 text-[#F6F2EB] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-extrabold">
              Encaissement &amp; Split Bill · {tableName}
            </h2>
            <p className="text-xs text-[#A8A095]">
              Reste à payer :{" "}
              <span className="font-extrabold text-[#F59E0B]">
                {formatDZD(remainingDZD)}
              </span>{" "}
              / {formatDZD(totalAmountDZD)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#A8A095] hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Modes de partage */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "EQUAL" as const, label: "Parts égales", icon: Users },
            { id: "BY_ITEM" as const, label: "Par article", icon: ListChecks },
            { id: "CUSTOM" as const, label: "Montant libre", icon: Banknote },
          ].map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                  active
                    ? "border-[#F59E0B] bg-amber-500/15 text-[#F59E0B]"
                    : "border-white/10 bg-[#12100E] text-[#A8A095]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {mode === "EQUAL" && (
          <div className="rounded-2xl border border-white/5 bg-[#12100E] p-3.5 flex items-center justify-between">
            <span className="text-xs text-[#A8A095]">Diviser par :</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSplitPeople(n)}
                  className={`h-8 w-8 rounded-lg text-xs font-bold ${
                    splitPeople === n
                      ? "bg-[#F59E0B] text-[#0F0E0D]"
                      : "bg-[#1A1715] text-[#F6F2EB] border border-white/10"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === "BY_ITEM" && (
          <div className="space-y-2 max-h-44 overflow-y-auto rounded-2xl border border-white/5 bg-[#12100E] p-3">
            {items.map((it) => {
              const unpaid = Math.max(0, it.quantity - it.paidQuantity);
              const selected = selectedItemQty[it.id] ?? 0;
              return (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate flex-1">
                    {it.name} ({unpaid} restant{unpaid > 1 ? "s" : ""})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={selected <= 0}
                      onClick={() =>
                        setSelectedItemQty((p) => ({
                          ...p,
                          [it.id]: Math.max(0, selected - 1),
                        }))
                      }
                      className="h-6 w-6 rounded bg-[#1A1715] border border-white/10 disabled:opacity-30"
                    >
                      -
                    </button>
                    <span className="w-4 text-center font-bold">{selected}</span>
                    <button
                      type="button"
                      disabled={selected >= unpaid}
                      onClick={() =>
                        setSelectedItemQty((p) => ({
                          ...p,
                          [it.id]: Math.min(unpaid, selected + 1),
                        }))
                      }
                      className="h-6 w-6 rounded bg-[#1A1715] border border-white/10 disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {mode === "CUSTOM" && (
          <input
            type="number"
            min={1}
            max={remainingDZD}
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#12100E] px-3.5 py-2.5 text-sm font-bold text-[#F6F2EB]"
          />
        )}

        {/* Moyen de paiement */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { id: "CASH" as const, label: "Cash", icon: Banknote },
            { id: "CIB" as const, label: "CIB", icon: CreditCard },
            { id: "EDAHABIA" as const, label: "Edahabia", icon: CreditCard },
            { id: "GOPOINTS" as const, label: "GoPoints", icon: Coins },
          ].map((pm) => {
            const Icon = pm.icon;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setMethod(pm.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-bold ${
                  method === pm.id
                    ? "border-[#F59E0B] bg-amber-500/15 text-[#F59E0B]"
                    : "border-white/10 bg-[#12100E] text-[#A8A095]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{pm.label}</span>
              </button>
            );
          })}
        </div>

        {/* Pourboire & Espèces reçues */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] text-[#A8A095]">
              Pourboire (DA)
            </label>
            <input
              type="number"
              min={0}
              value={tipDZD}
              onChange={(e) => setTipDZD(Math.max(0, parseInt(e.target.value || "0", 10) || 0))}
              className="w-full rounded-xl border border-white/10 bg-[#12100E] px-3 py-2 text-xs font-bold"
            />
          </div>
          {method === "CASH" && (
            <div>
              <label className="mb-1 block text-[11px] text-[#A8A095]">
                Espèces reçues (DA)
              </label>
              <input
                type="number"
                min={0}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(dueWithTip)}
                className="w-full rounded-xl border border-white/10 bg-[#12100E] px-3 py-2 text-xs font-bold"
              />
            </div>
          )}
        </div>

        {method === "CASH" && changeGivenDZD > 0 && (
          <p className="text-xs font-bold text-emerald-400">
            Monnaie à rendre : {formatDZD(changeGivenDZD)}
          </p>
        )}

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button
          type="button"
          disabled={submitting || amountToPay <= 0}
          onClick={handlePay}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-3.5 text-sm font-extrabold text-[#0F0E0D] disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Encaisser {formatDZD(dueWithTip)}</span>
        </button>
      </div>
    </div>
  );
}
