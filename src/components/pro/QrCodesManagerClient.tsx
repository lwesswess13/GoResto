"use client";

import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Printer,
  RefreshCw,
  QrCode,
  Lock,
  Unlock,
  CheckSquare,
  Square,
  Loader2,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import {
  generateMissingQrTokensAction,
  regenerateTableQrTokenAction,
  toggleTableSessionPinAction,
} from "@/modules/qr/actions";

export interface QrTableRow {
  id: string;
  name: string;
  qrToken: string | null;
  activeSessionPin: string | null;
  areaName: string;
}

interface QrCodesManagerClientProps {
  restaurantId: string;
  restaurantName: string;
  baseUrl: string;
  initialTables: QrTableRow[];
}

export function QrCodesManagerClient({
  restaurantId,
  restaurantName,
  baseUrl,
  initialTables,
}: QrCodesManagerClientProps) {
  const [tables, setTables] = useState<QrTableRow[]>(initialTables);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialTables.map((t) => t.id))
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyUrl = async (tableId: string, token: string) => {
    const path = `/t/${token}`;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(tableId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const missingCount = tables.filter((t) => !t.qrToken).length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleGenerateMissing = async () => {
    setGeneratingAll(true);
    const res = await generateMissingQrTokensAction(restaurantId);
    setGeneratingAll(false);
    if (res.success) {
      window.location.reload();
    }
  };

  const handleRegenerate = async (table: QrTableRow) => {
    if (
      table.qrToken &&
      !window.confirm(
        `Régénérer le QR code de "${table.name}" ? L'ancien chevalet imprimé ne fonctionnera plus.`
      )
    ) {
      return;
    }
    setBusyId(table.id);
    const res = await regenerateTableQrTokenAction(restaurantId, table.id);
    setBusyId(null);
    if (res.success && res.qrToken) {
      setTables((prev) =>
        prev.map((t) =>
          t.id === table.id ? { ...t, qrToken: res.qrToken! } : t
        )
      );
    }
  };

  const handleTogglePin = async (table: QrTableRow) => {
    setBusyId(table.id);
    const enable = !table.activeSessionPin;
    const res = await toggleTableSessionPinAction(
      restaurantId,
      table.id,
      enable
    );
    setBusyId(null);
    if (res.success) {
      setTables((prev) =>
        prev.map((t) =>
          t.id === table.id ? { ...t, activeSessionPin: res.pin ?? null } : t
        )
      );
    }
  };

  const printableTables = tables.filter(
    (t) => t.qrToken && selectedIds.has(t.id)
  );

  return (
    <div className="space-y-6">
      {/* Barre d'actions (masquée à l'impression) */}
      <div className="print:hidden flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#1A1715] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#F6F2EB] flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#F59E0B]" />
            <span>Chevalets QR Code · {restaurantName}</span>
          </h1>
          <p className="mt-1 text-xs text-[#A8A095]">
            Sélectionnez vos tables puis imprimez ou exportez en PDF (format A4 prêt à découper).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {missingCount > 0 && (
            <button
              type="button"
              disabled={generatingAll}
              onClick={handleGenerateMissing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-[#F59E0B] hover:bg-amber-500/25 cursor-pointer"
            >
              {generatingAll ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              <span>Générer {missingCount} QR manquant(s)</span>
            </button>
          )}

          <button
            type="button"
            disabled={printableTables.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 hover:brightness-110 disabled:opacity-40 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Exporter PDF / Imprimer ({printableTables.length})</span>
          </button>
        </div>
      </div>

      {/* Grille d'aperçu & d'impression A4 */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
        {tables.map((table) => {
          const isSelected = selectedIds.has(table.id);
          const url = table.qrToken ? `${baseUrl}/t/${table.qrToken}` : null;
          const isBusy = busyId === table.id;

          return (
            <div
              key={table.id}
              className={`break-inside-avoid rounded-2xl border p-4 transition ${
                !isSelected ? "print:hidden opacity-60" : ""
              } border-white/10 bg-[#1A1715] print:border-amber-500 print:bg-[#FAF8F5]`}
            >
              {/* Contrôles B2B (masqués à l'impression) */}
              <div className="print:hidden mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <button
                  type="button"
                  onClick={() => toggleSelect(table.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F6F2EB]"
                >
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4 text-[#F59E0B]" />
                  ) : (
                    <Square className="h-4 w-4 text-[#A8A095]" />
                  )}
                  <span>{table.name}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleTogglePin(table)}
                    title={
                      table.activeSessionPin
                        ? `PIN actif : ${table.activeSessionPin}`
                        : "Activer un code PIN à 4 chiffres"
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                      table.activeSessionPin
                        ? "border-amber-500/40 bg-amber-500/15 text-[#F59E0B]"
                        : "border-white/10 bg-[#12100E] text-[#A8A095]"
                    }`}
                  >
                    {table.activeSessionPin ? (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>PIN {table.activeSessionPin}</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" />
                        <span>Sans PIN</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRegenerate(table)}
                    title="Régénérer le QR code"
                    className="rounded-lg border border-white/10 bg-[#12100E] p-1.5 text-[#A8A095] hover:border-amber-500/40 hover:text-[#F59E0B]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isBusy ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
              </div>

              {/* Chevalet Imprimable (économe en encre sur fond blanc cassé) */}
              <div className="flex flex-col items-center rounded-xl border-2 border-[#EA580C] bg-[#FAF8F5] p-5 text-center text-[#18181B]">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
                  {restaurantName}
                </p>
                <h2 className="mt-1 text-2xl font-black tracking-tight uppercase">
                  TABLE {table.name}
                </h2>
                <p className="text-[10px] font-medium text-[#6B6860]">
                  {table.areaName}
                </p>

                <div className="my-4 rounded-xl border border-[#E6E2DA] bg-white p-3 shadow-xs">
                  {url ? (
                    <QRCodeSVG value={url} size={148} level="M" />
                  ) : (
                    <div className="flex h-[148px] w-[148px] items-center justify-center text-xs text-zinc-400">
                      QR non généré
                    </div>
                  )}
                </div>

                <p className="text-xs font-extrabold text-[#18181B]">
                  Scannez pour voir le menu &amp; commander
                </p>
                <p className="mt-2 text-[9px] font-semibold uppercase tracking-wider text-[#6B6860]">
                  Propulsé par GoResto
                </p>
              </div>

              {table.qrToken && (
                <div className="print:hidden mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#12100E] px-3 py-2 text-[11px]">
                  <a
                    href={`/t/${table.qrToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 truncate font-mono text-[#F59E0B] hover:underline"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">/t/{table.qrToken}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(table.id, table.qrToken!)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#1A1715] px-2 py-1 text-[10px] font-bold text-[#F6F2EB] hover:border-amber-500/40"
                  >
                    {copiedId === table.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
