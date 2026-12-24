"use client";

import { useState, useTransition } from "react";
import {
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Printer,
  Download,
} from "lucide-react";
import { generateDailyZReport } from "@/modules/pos/actions";
import { formatDZD } from "@/lib/algeria-formatters";
import type { ChannelBreakdownMetrics } from "./ChannelBreakdownSection";
import type { ChannelOrderDetail } from "@/lib/revenue-analytics";

export interface ZReportSummary {
  id: string;
  totalCashDZD: number;
  totalCardDZD: number;
  totalOrdersCount: number;
  totalCoversCount: number;
  closedAt: string | null;
}

interface GenerateZReportButtonProps {
  restaurantId: string;
  restaurantName: string;
  initialZReport: ZReportSummary | null;
  requirePaymentType?: boolean;
  breakdown?: ChannelBreakdownMetrics;
  detailedOrders?: ChannelOrderDetail[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(";") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function GenerateZReportButton({
  restaurantId,
  restaurantName,
  initialZReport,
  requirePaymentType = false,
  breakdown,
  detailedOrders = [],
}: GenerateZReportButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [zReport, setZReport] = useState<ZReportSummary | null>(initialZReport);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    msg: string;
  } | null>(null);

  const handleClick = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await generateDailyZReport(restaurantId);
      if (!res.success || !res.data) {
        setFeedback({
          type: "err",
          msg: res.error ?? "Impossible de générer la Clôture Z.",
        });
        return;
      }

      setZReport({
        id: res.data.id,
        totalCashDZD: res.data.totalCashDZD,
        totalCardDZD: res.data.totalCardDZD,
        totalOrdersCount: res.data.totalOrdersCount,
        totalCoversCount: res.data.totalCoversCount,
        closedAt: res.data.closedAt
          ? new Date(res.data.closedAt).toISOString()
          : new Date().toISOString(),
      });
      setFeedback({
        type: "ok",
        msg: res.message ?? "Clôture Z journalière générée et verrouillée.",
      });
    });
  };

  const handleExportZCsv = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const totalRevenue =
      breakdown?.totalRevenue ??
      (zReport ? zReport.totalCashDZD + zReport.totalCardDZD : 0);

    const summaryLines = [
      ["Rapport Z-Report GoResto", restaurantName].map(escapeCsvCell).join(";"),
      ["Date", todayStr].map(escapeCsvCell).join(";"),
      ["CA Total Encaissé (DA)", totalRevenue].map(escapeCsvCell).join(";"),
      [
        "Total Sur place (DA)",
        breakdown?.dineInRevenue ?? totalRevenue,
        `${breakdown?.dineInSharePercent ?? 100}%`,
      ]
        .map(escapeCsvCell)
        .join(";"),
      [
        "Total Click & Collect (DA)",
        breakdown?.takeawayRevenue ?? 0,
        `${breakdown?.takeawaySharePercent ?? 0}%`,
      ]
        .map(escapeCsvCell)
        .join(";"),
      ["No-shows (hors CA)", breakdown?.noShowCount ?? 0]
        .map(escapeCsvCell)
        .join(";"),
      "",
      ["Canal", "Code / Table", "Heure", "Moyen de paiement", "Statut", "Montant (DA)"]
        .map(escapeCsvCell)
        .join(";"),
    ];

    const detailLines = detailedOrders.map((ord) =>
      [
        ord.channel,
        ord.codeOrTable,
        new Date(ord.timeIso).toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        ord.paymentMethod,
        ord.status,
        ord.amountDZD,
      ]
        .map(escapeCsvCell)
        .join(";")
    );

    const csvContent = "\uFEFF" + [...summaryLines, ...detailLines].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `z-report-${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button
          type="button"
          disabled={isPending}
          onClick={handleClick}
          className="px-5 py-2.5 rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
          <span>
            {isPending
              ? "Génération en cours..."
              : zReport
                ? "Actualiser Clôture Z du Jour"
                : "Générer Clôture Z du Jour"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleExportZCsv}
          className="px-3.5 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--input-bg)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-emerald-500" />
          Exporter CSV
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-3.5 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--input-bg)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5 text-[#F59E0B]" />
          Exporter PDF / Imprimer
        </button>
      </div>

      {feedback && (
        <div
          className={`print:hidden flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
              : "bg-[#D94E28]/10 text-[#D94E28] border-[#D94E28]/20"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {zReport && (
        <div className="print:hidden p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 text-xs space-y-2">
          <div className="flex items-center justify-between gap-4">
            <span className="font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider text-[11px]">
              Ticket Z Verrouillé — {restaurantName}
            </span>
            {zReport.closedAt && (
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                {new Date(zReport.closedAt).toLocaleTimeString("fr-FR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </span>
            )}
          </div>
          <div
            className={`grid grid-cols-2 ${
              requirePaymentType ? "sm:grid-cols-4" : "sm:grid-cols-2"
            } gap-2 font-mono`}
          >
            {requirePaymentType && (
              <>
                <div>
                  <div className="text-[10px] text-[var(--muted-foreground)] font-sans">
                    Espèces
                  </div>
                  <div className="font-extrabold">
                    {formatDZD(zReport.totalCashDZD)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--muted-foreground)] font-sans">
                    Carte CIB / QR
                  </div>
                  <div className="font-extrabold">
                    {formatDZD(zReport.totalCardDZD)}
                  </div>
                </div>
              </>
            )}
            <div>
              <div className="text-[10px] text-[var(--muted-foreground)] font-sans">
                Total Z
              </div>
              <div className="font-extrabold text-emerald-700 dark:text-emerald-400">
                {formatDZD(zReport.totalCashDZD + zReport.totalCardDZD)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[var(--muted-foreground)] font-sans">
                Volume
              </div>
              <div className="font-extrabold">
                {zReport.totalOrdersCount} add. • {zReport.totalCoversCount} couv.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feuille imprimable @media print fond blanc propre pour comptable / PDF */}
      <div className="hidden print:block fixed inset-0 z-[9999] bg-white text-black p-8 space-y-6">
        <div className="border-b-2 border-black pb-4 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">
              Bilan de Clôture (Z-Report)
            </h1>
            <p className="text-sm font-bold mt-1">{restaurantName}</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-bold">
              Date : {new Date().toLocaleDateString("fr-FR")}
            </p>
            <p>
              Généré à :{" "}
              {new Date().toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>

        {breakdown && (
          <>
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider mb-2">
                Répartition par Canal
              </h2>
              <table className="w-full border-collapse border border-gray-300 text-xs">
                <thead>
                  <tr className="bg-gray-100 text-left">
                    <th className="border border-gray-300 px-3 py-2">Canal</th>
                    <th className="border border-gray-300 px-3 py-2">
                      Commandes
                    </th>
                    <th className="border border-gray-300 px-3 py-2">
                      Panier Moyen
                    </th>
                    <th className="border border-gray-300 px-3 py-2">Part %</th>
                    <th className="border border-gray-300 px-3 py-2 text-right">
                      CA Encaissé
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-gray-300 px-3 py-2 font-bold">
                      Réservations / Sur place
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {breakdown.dineInOrdersCount}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {formatDZD(breakdown.dineInAverageBasket)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {breakdown.dineInSharePercent}%
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-mono font-bold">
                      {formatDZD(breakdown.dineInRevenue)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 px-3 py-2 font-bold">
                      Click &amp; Collect (À emporter)
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {breakdown.takeawayOrdersCount}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {formatDZD(breakdown.takeawayAverageBasket)}
                    </td>
                    <td className="border border-gray-300 px-3 py-2">
                      {breakdown.takeawaySharePercent}%
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-mono font-bold">
                      {formatDZD(breakdown.takeawayRevenue)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h2 className="text-xs font-black uppercase tracking-wider mb-2">
                {requirePaymentType
                  ? "Détail par Moyen de Paiement"
                  : "Synthèse Finale"}
              </h2>
              <table className="w-full border-collapse border border-gray-300 text-xs">
                <tbody>
                  {requirePaymentType && (
                    <>
                      <tr>
                        <td className="border border-gray-300 px-3 py-2 font-semibold">
                          Espèces (CASH)
                        </td>
                        <td className="border border-gray-300 px-3 py-2 text-right font-mono font-bold">
                          {formatDZD(
                            zReport?.totalCashDZD ??
                              breakdown.totalRevenue -
                                (zReport?.totalCardDZD ?? 0)
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-gray-300 px-3 py-2 font-semibold">
                          Carte CIB / EDAHABIA / QR
                        </td>
                        <td className="border border-gray-300 px-3 py-2 text-right font-mono font-bold">
                          {formatDZD(zReport?.totalCardDZD ?? 0)}
                        </td>
                      </tr>
                    </>
                  )}
                  <tr className="bg-gray-100 font-black text-sm">
                    <td className="border border-gray-300 px-3 py-2.5">
                      TOTAL FINAL ENCAISSÉ
                    </td>
                    <td className="border border-gray-300 px-3 py-2.5 text-right font-mono">
                      {formatDZD(breakdown.totalRevenue)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {breakdown.noShowCount > 0 && (
              <p className="text-[11px] text-gray-600">
                Indicateur informatif (hors CA) : {breakdown.noShowCount}{" "}
                commande(s) Click &amp; Collect non récupérée(s) (No-Show) —
                manque à gagner estimé : {formatDZD(breakdown.noShowEstimatedLoss)}.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
