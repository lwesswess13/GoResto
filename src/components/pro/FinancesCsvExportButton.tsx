"use client";

import { Download } from "lucide-react";

export interface FinanceExportRow {
  dateIso: string;
  tableOrType: string;
  customer: string;
  paymentMethods: string;
  subtotalDZD: number;
  discountDZD: number;
  taxAmountDZD: number;
  tipDZD: number;
  totalAmountDZD: number;
}

interface FinancesCsvExportButtonProps {
  restaurantName: string;
  periodLabel: string;
  rows: FinanceExportRow[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(";") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function FinancesCsvExportButton({
  restaurantName,
  periodLabel,
  rows,
}: FinancesCsvExportButtonProps) {
  const handleExport = () => {
    const headers = [
      "Date",
      "Table / Type",
      "Client",
      "Mode de paiement",
      "Sous-total (DA)",
      "Remise (DA)",
      "TVA (DA)",
      "Pourboire (DA)",
      "Total TTC (DA)",
    ];

    const lines = [
      headers.map(escapeCsvCell).join(";"),
      ...rows.map((r) =>
        [
          r.dateIso,
          r.tableOrType,
          r.customer,
          r.paymentMethods,
          r.subtotalDZD,
          r.discountDZD,
          r.taxAmountDZD,
          r.tipDZD,
          r.totalAmountDZD,
        ]
          .map(escapeCsvCell)
          .join(";")
      ),
    ];

    // BOM UTF-8 pour ouverture directe dans Excel sans problème d'accents
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const safeSlug = restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const safeDate = new Date().toISOString().slice(0, 10);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `goresto-finances-${safeSlug || "resto"}-${safeDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={rows.length === 0}
      title={`Exporter les encaissements (${periodLabel}) au format CSV Excel`}
      className="px-4 py-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--input-bg)] disabled:opacity-40 text-xs font-extrabold flex items-center gap-2 transition-colors"
    >
      <Download className="h-4 w-4 text-emerald-600" />
      <span>Export CSV ({rows.length})</span>
    </button>
  );
}
