import { formatDZD } from "./algeria-formatters";

export interface ThermalReceiptLine {
  name: string;
  variantName?: string | null;
  modifiersLabel?: string;
  quantity: number;
  unitPriceDZD: number;
}

export interface ThermalReceiptData {
  restaurantName: string;
  orderTypeLabel: string;
  tableName?: string | null;
  paymentMethodLabel: string;
  lines: ThermalReceiptLine[];
  subtotalDZD: number;
  discountDZD: number;
  taxAmountDZD: number;
  tipDZD: number;
  totalAmountDZD: number;
  printedAt?: Date;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Ouvre une fenêtre d'impression calibrée pour imprimante thermique 80mm (0 DA, sans pilote propriétaire).
 */
export function printThermalReceipt80mm(data: ThermalReceiptData): boolean {
  if (typeof window === "undefined") return false;

  const printWin = window.open("", "_blank", "width=340,height=640");
  if (!printWin) return false;

  const printedAt = data.printedAt ?? new Date();
  const dateStr = printedAt.toLocaleString("fr-DZ", {
    timeZone: "Africa/Algiers",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const rowsHtml = data.lines
    .map((line) => {
      const lineTotal = line.unitPriceDZD * line.quantity;
      const variantHtml = line.variantName
        ? ` (${escapeHtml(line.variantName)})`
        : "";
      const modHtml = line.modifiersLabel
        ? `<div class="sub">+ ${escapeHtml(line.modifiersLabel)}</div>`
        : "";
      return `
        <div class="item">
          <div class="row">
            <span><strong>${line.quantity}x</strong> ${escapeHtml(line.name)}${variantHtml}</span>
            <span class="amt">${escapeHtml(formatDZD(lineTotal))}</span>
          </div>
          ${modHtml}
        </div>
      `;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Ticket - ${escapeHtml(data.restaurantName)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Courier New", Courier, monospace;
      width: 72mm;
      margin: 0 auto;
      padding: 4px 0;
      color: #000;
      font-size: 12px;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .title { font-size: 15px; font-weight: 800; text-transform: uppercase; }
    .sep { border-top: 1px dashed #000; margin: 7px 0; }
    .row { display: flex; justify-content: space-between; gap: 6px; }
    .amt { white-space: nowrap; font-weight: 700; }
    .item { margin-bottom: 4px; }
    .sub { font-size: 10px; padding-left: 12px; color: #222; }
    .total { font-size: 15px; font-weight: 800; }
    .footer { font-size: 10px; margin-top: 10px; text-align: center; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">${escapeHtml(data.restaurantName)}</div>
    <div>${escapeHtml(dateStr)}</div>
    <div class="bold">${escapeHtml(data.orderTypeLabel)}${data.tableName ? ` • ${escapeHtml(data.tableName)}` : ""}</div>
  </div>
  <div class="sep"></div>
  ${rowsHtml}
  <div class="sep"></div>
  <div class="row"><span>Sous-total</span><span>${escapeHtml(formatDZD(data.subtotalDZD))}</span></div>
  ${data.discountDZD > 0 ? `<div class="row"><span>Remise</span><span>-${escapeHtml(formatDZD(data.discountDZD))}</span></div>` : ""}
  ${data.taxAmountDZD > 0 ? `<div class="row"><span>TVA</span><span>${escapeHtml(formatDZD(data.taxAmountDZD))}</span></div>` : ""}
  ${data.tipDZD > 0 ? `<div class="row"><span>Pourboire</span><span>${escapeHtml(formatDZD(data.tipDZD))}</span></div>` : ""}
  <div class="sep"></div>
  <div class="row total"><span>TOTAL</span><span>${escapeHtml(formatDZD(data.totalAmountDZD))}</span></div>
  <div class="row"><span>Règlement</span><span>${escapeHtml(data.paymentMethodLabel)}</span></div>
  <div class="footer">
    Merci de votre visite !<br/>
    Propulsé par GoResto Algérie
  </div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  return true;
}
