"use client";

import React, { useState, useTransition } from "react";
import {
  X,
  Banknote,
  CreditCard,
  Printer,
  Users,
  CheckSquare,
  CheckCircle2,
  Loader2,
  Wallet,
} from "lucide-react";
import { registerOrderPayment, closeAndFreeTable } from "@/modules/pos/actions";
import { ActiveOrderData } from "./QuickOrderDrawer";

interface SplitPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: ActiveOrderData;
  tableId: string;
  tableName: string;
  restaurantName: string;
  onPaymentComplete: () => void;
}

export function SplitPaymentModal({
  isOpen,
  onClose,
  order,
  tableId,
  tableName,
  restaurantName,
  onPaymentComplete,
}: SplitPaymentModalProps) {
  const [splitMode, setSplitMode] = useState<"FULL" | "EQUAL" | "BY_ITEMS">("FULL");
  const [guestsSplitCount, setGuestsSplitCount] = useState<number>(2);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "EDAHABIA_CIB" | "OTHER">("CASH");
  const [customAmountDZD, setCustomAmountDZD] = useState<number>(order.totalAmountDZD);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOpen) return null;

  const paymentsList = order.payments ?? [];
  const alreadyPaidDZD = paymentsList.reduce((acc, p) => acc + p.amountDZD, 0);
  const remainingTotalDZD = Math.max(0, order.totalAmountDZD - alreadyPaidDZD);

  const equalShareDZD =
    guestsSplitCount > 0
      ? Math.ceil(remainingTotalDZD / guestsSplitCount)
      : remainingTotalDZD;

  const selectedItemsTotalDZD = order.items
    .filter((i) => selectedItemIds.includes(i.id))
    .reduce((sum, i) => sum + i.unitPriceDZD * i.quantity, 0);

  const activeAmountToPayDZD =
    splitMode === "EQUAL"
      ? equalShareDZD
      : splitMode === "BY_ITEMS"
      ? selectedItemsTotalDZD
      : customAmountDZD || remainingTotalDZD;

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePayShare = () => {
    if (activeAmountToPayDZD <= 0) {
      setErrorMsg("Montant d'encaissement invalide.");
      return;
    }
    setErrorMsg(null);
    setStatusMessage(null);

    startTransition(async () => {
      const res = await registerOrderPayment(
        order.id,
        activeAmountToPayDZD,
        paymentMethod
      );

      if (res.success && res.data) {
        setStatusMessage(res.message || "Paiement enregistré.");
        setSelectedItemIds([]);
        if (res.data.isFullyPaid) {
          await closeAndFreeTable(tableId, order.id);
          onPaymentComplete();
        } else {
          setCustomAmountDZD(res.data.remainingDZD);
        }
      } else {
        setErrorMsg(res.error || "Échec du paiement.");
      }
    });
  };

  const handlePrintThermalReceipt = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #thermal-receipt-80mm,
          #thermal-receipt-80mm * {
            visibility: visible !important;
          }
          #thermal-receipt-80mm {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            padding: 4mm !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-family: monospace !important;
            font-size: 12px !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      <div className="bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--input-bg)]">
          <div>
            <h2 className="text-lg font-extrabold">
              Encaissement & Division de Note • {tableName}
            </h2>
            <p className="text-xs text-[var(--muted-foreground)]">
              Total addition : {order.totalAmountDZD.toLocaleString("fr-FR")} DA • Reste à
              encaisser :{" "}
              <strong className="text-[#D94E28]">
                {remainingTotalDZD.toLocaleString("fr-FR")} DA
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-[var(--border)] hover:bg-rose-500/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setSplitMode("FULL");
                setCustomAmountDZD(remainingTotalDZD);
              }}
              className={`p-3 rounded-2xl border text-xs font-extrabold flex flex-col items-center gap-1.5 transition-all ${
                splitMode === "FULL"
                  ? "bg-[#D94E28] text-white border-[#D94E28]"
                  : "bg-[var(--input-bg)] border-[var(--border)]"
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>Total / Montant libre</span>
            </button>

            <button
              type="button"
              onClick={() => setSplitMode("EQUAL")}
              className={`p-3 rounded-2xl border text-xs font-extrabold flex flex-col items-center gap-1.5 transition-all ${
                splitMode === "EQUAL"
                  ? "bg-[#D94E28] text-white border-[#D94E28]"
                  : "bg-[var(--input-bg)] border-[var(--border)]"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Parts Égales</span>
            </button>

            <button
              type="button"
              onClick={() => setSplitMode("BY_ITEMS")}
              className={`p-3 rounded-2xl border text-xs font-extrabold flex flex-col items-center gap-1.5 transition-all ${
                splitMode === "BY_ITEMS"
                  ? "bg-[#D94E28] text-white border-[#D94E28]"
                  : "bg-[var(--input-bg)] border-[var(--border)]"
              }`}
            >
              <CheckSquare className="h-4 w-4" />
              <span>Par Plats</span>
            </button>
          </div>

          {splitMode === "FULL" && (
            <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-2">
              <label className="block text-xs font-bold">
                Montant à encaisser maintenant (DA)
              </label>
              <input
                type="number"
                min={1}
                max={remainingTotalDZD}
                value={customAmountDZD}
                onChange={(e) => setCustomAmountDZD(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] font-mono text-lg font-extrabold"
              />
            </div>
          )}

          {splitMode === "EQUAL" && (
            <div className="p-4 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] flex items-center justify-between">
              <div>
                <span className="text-xs font-bold block">Nombre de convives</span>
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  Division équitable du solde restant
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGuestsSplitCount(Math.max(2, guestsSplitCount - 1))}
                  className="h-9 w-9 rounded-xl border border-[var(--border)] bg-[var(--card)] font-extrabold"
                >
                  -
                </button>
                <span className="font-mono text-lg font-black w-8 text-center">
                  {guestsSplitCount}
                </span>
                <button
                  type="button"
                  onClick={() => setGuestsSplitCount(guestsSplitCount + 1)}
                  className="h-9 w-9 rounded-xl border border-[var(--border)] bg-[var(--card)] font-extrabold"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {splitMode === "BY_ITEMS" && (
            <div className="space-y-2 max-h-48 overflow-y-auto p-3 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)]">
              <p className="text-xs font-bold mb-2">
                Cochez les plats réglés par ce convive :
              </p>
              {order.items.map((item) => {
                const checked = selectedItemIds.includes(item.id);
                const dishName =
                  item.nameFr || item.menuItem?.nameFr || "Article";
                return (
                  <label
                    key={item.id}
                    onClick={() => toggleItemSelection(item.id)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer text-xs ${
                      checked
                        ? "bg-[#D94E28]/10 border-[#D94E28] font-bold"
                        : "bg-[var(--card)] border-[var(--border)]"
                    }`}
                  >
                    <span>
                      {item.quantity}x {dishName}
                    </span>
                    <span className="font-mono font-extrabold">
                      {(item.unitPriceDZD * item.quantity).toLocaleString("fr-FR")} DA
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] block">
              Mode de Règlement
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("CASH")}
                className={`p-3.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 ${
                  paymentMethod === "CASH"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-[var(--input-bg)] border-[var(--border)]"
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>Espèces (DZD)</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("EDAHABIA_CIB")}
                className={`p-3.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-2 ${
                  paymentMethod === "EDAHABIA_CIB"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-[var(--input-bg)] border-[var(--border)]"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>CIB / Edahabia</span>
              </button>
            </div>
          </div>

          <div
            id="thermal-receipt-80mm"
            className="p-4 rounded-2xl bg-white text-black border border-zinc-300 font-mono text-xs space-y-2"
          >
            <div className="text-center border-b border-dashed border-zinc-400 pb-2">
              <p className="font-black text-sm uppercase">{restaurantName}</p>
              <p className="text-[10px]">
                Table : {tableName} • {new Date().toLocaleString("fr-FR")}
              </p>
              <p className="text-[10px]">Ticket #{order.id.slice(0, 8).toUpperCase()}</p>
            </div>

            <div className="space-y-1 py-1">
              {order.items.map((item) => {
                const dishName =
                  item.nameFr || item.menuItem?.nameFr || "Article";
                return (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.quantity}x {dishName}
                    </span>
                    <span>
                      {(item.unitPriceDZD * item.quantity).toLocaleString("fr-FR")} DA
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-dashed border-zinc-400 pt-2 flex justify-between font-black text-sm">
              <span>TOTAL TTC</span>
              <span>{order.totalAmountDZD.toLocaleString("fr-FR")} DA</span>
            </div>
            <p className="text-center text-[10px] pt-1">
              Merci de votre visite • GoResto POS
            </p>
          </div>
        </div>

        <div className="p-5 border-t border-[var(--border)] bg-[var(--input-bg)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrintThermalReceipt}
            className="px-4 py-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] text-xs font-extrabold flex items-center gap-2 hover:border-[#D94E28]"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimer Ticket 80mm</span>
          </button>

          <button
            type="button"
            disabled={isPending || activeAmountToPayDZD <= 0}
            onClick={handlePayShare}
            className="flex-1 py-3 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Validation...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Valider l&apos;encaissement (
                  {activeAmountToPayDZD.toLocaleString("fr-FR")} DA)
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
