"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, QrCode } from "lucide-react";

interface ShareKitCardProps {
  slug: string;
  restaurantName: string;
}

export function ShareKitCard({ slug, restaurantName }: ShareKitCardProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/restaurant/${slug}`
      : `https://goresto.dz/restaurant/${slug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadQr = () => {
    const svg = qrContainerRef.current?.querySelector("svg");
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${slug}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] block">
          Lien de réservation directe
        </span>
        <p className="text-xs font-mono truncate text-[var(--foreground)]">
          /restaurant/{slug}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--olive)]" />
              <span>Copié</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copier le lien</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowQr((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
        >
          <QrCode className="h-3.5 w-3.5 text-[#D94E28]" />
          <span>{showQr ? "Masquer QR" : "QR Vitrine"}</span>
        </button>
      </div>

      {showQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowQr(false)}
        >
          <div
            className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-center space-y-4 max-w-xs w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold">{restaurantName}</h3>
            <div ref={qrContainerRef} className="inline-block p-3 bg-white rounded-xl">
              <QRCodeSVG value={shareUrl} size={180} level="M" />
            </div>
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Scannez pour réserver une table
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Télécharger
              </button>
              <button
                type="button"
                onClick={() => setShowQr(false)}
                className="flex-1 min-h-[44px] rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
