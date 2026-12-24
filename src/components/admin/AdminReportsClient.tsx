"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ReportCategory, ReportReporterType, ReportStatus } from "@prisma/client";
import { updateReportAdminAction } from "@/modules/reports/actions";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import {
  Flag,
  MessageSquare,
  CheckCircle2,
  Clock,
  XCircle,
  Store,
  User,
  ExternalLink,
} from "lucide-react";

export interface AdminReportDTO {
  id: string;
  reporterType: ReportReporterType;
  category: ReportCategory;
  status: ReportStatus;
  reporterName: string;
  reporterPhone: string | null;
  reporterEmail: string | null;
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantSlug: string | null;
  subject: string;
  description: string;
  adminNote: string | null;
  createdAtIso: string;
}

const CATEGORY_LABELS: Record<ReportCategory, string> = {
  RESERVATION_ISSUE: "Problème réservation",
  BILLING_DISPUTE: "Litige addition / paiement",
  ABUSE_OR_FAKE_REVIEW: "Abus / Faux avis / No-show",
  HYGIENE_OR_QUALITY: "Hygiène / Qualité",
  TECHNICAL_BUG: "Bug technique",
  SUSPENSION_APPEAL: "Contestation suspension",
  OTHER: "Autre",
};

export function AdminReportsClient({ reports }: { reports: AdminReportDTO[] }) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && r.reporterType !== typeFilter) return false;
      return true;
    });
  }, [reports, statusFilter, typeFilter]);

  const handleUpdate = (reportId: string, status: ReportStatus) => {
    const note = notes[reportId];
    startTransition(async () => {
      await updateReportAdminAction({
        reportId,
        status,
        ...(note !== undefined ? { adminNote: note } : {}),
      });
    });
  };

  return (
    <div className="space-y-5">
      <div className="bg-card border border-border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: `Tous (${reports.length})` },
            {
              key: "OPEN",
              label: `Ouverts (${reports.filter((r) => r.status === "OPEN").length})`,
            },
            {
              key: "IN_PROGRESS",
              label: `En cours (${reports.filter((r) => r.status === "IN_PROGRESS").length})`,
            },
            {
              key: "RESOLVED",
              label: `Résolus (${reports.filter((r) => r.status === "RESOLVED").length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === tab.key
                  ? "bg-[#D94E28] text-foreground"
                  : "bg-background text-muted-foreground border border-border hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-background border border-border text-xs text-foreground font-semibold"
        >
          <option value="ALL">Clients & Restaurateurs</option>
          <option value="CUSTOMER">Clients uniquement</option>
          <option value="RESTAURATEUR">Restaurateurs uniquement</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-card border border-border rounded-2xl text-xs text-muted-foreground">
          Aucun signalement dans cette catégorie.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className={`bg-card border rounded-2xl p-5 space-y-4 ${
                rep.status === "OPEN" ? "border-rose-500/40" : "border-border"
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-border pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        rep.reporterType === "RESTAURATEUR"
                          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          : "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                      }`}
                    >
                      {rep.reporterType === "RESTAURATEUR" ? (
                        <Store className="h-3 w-3" />
                      ) : (
                        <User className="h-3 w-3" />
                      )}
                      {rep.reporterType === "RESTAURATEUR" ? "Restaurateur" : "Client"}
                    </span>

                    <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-bold">
                      {CATEGORY_LABELS[rep.category]}
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        rep.status === "OPEN"
                          ? "bg-rose-500/20 text-rose-300"
                          : rep.status === "IN_PROGRESS"
                          ? "bg-amber-500/20 text-amber-300"
                          : rep.status === "RESOLVED"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-zinc-700 text-muted-foreground"
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                    <Flag className="h-3.5 w-3.5 text-[#D94E28]" />
                    {rep.subject}
                  </h3>

                  <p className="text-xs text-muted-foreground">
                    Par <strong className="text-foreground">{rep.reporterName}</strong>
                    {rep.reporterPhone ? ` • ${rep.reporterPhone}` : ""}
                    {rep.reporterEmail ? ` • ${rep.reporterEmail}` : ""}
                    {rep.restaurantName && (
                      <>
                        {" "}
                        • Concernant{" "}
                        <Link
                          href="/admin/restaurants"
                          className="text-[#D94E28] font-bold hover:underline inline-flex items-center gap-1"
                        >
                          {rep.restaurantName}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.reporterPhone && (
                    <a
                      href={buildWhatsAppUrl(
                        rep.reporterPhone,
                        `Salam ${rep.reporterName}, suite à votre signalement GoResto ("${rep.subject}") : `
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Répondre WhatsApp
                    </a>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-background border border-border text-xs text-foreground whitespace-pre-line">
                {rep.description}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <div className="flex-1">
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    Note interne / Décision Admin
                  </label>
                  <input
                    type="text"
                    value={notes[rep.id] ?? rep.adminNote ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                    }
                    placeholder="Ex: Restaurant contacté, remboursement validé..."
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleUpdate(rep.id, "IN_PROGRESS")}
                    className="px-3 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    En cours
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleUpdate(rep.id, "RESOLVED")}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Résolu
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleUpdate(rep.id, "DISMISSED")}
                    className="px-3 py-2 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 text-muted-foreground text-xs font-bold flex items-center gap-1"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Classer
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
