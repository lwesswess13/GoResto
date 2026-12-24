"use client";

import React, { useState, useTransition } from "react";
import { BugReportStatus } from "@prisma/client";
import {
  Bug,
  GitPullRequest,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Loader2,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  approveAndMergeBugFix,
  rejectBugFix,
} from "@/modules/admin/bug-actions";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

export interface BugReportDTO {
  id: string;
  title: string;
  description: string;
  pageUrl: string;
  consoleErrors: unknown;
  userAgent: string | null;
  viewport: string | null;
  status: BugReportStatus;
  aiSummary: string | null;
  aiPatchDiff: string | null;
  prNumber: number | null;
  prUrl: string | null;
  branchName: string | null;
  previewUrl: string | null;
  createdAt: string;
}

const STATUS_BADGES: Record<BugReportStatus, string> = {
  OPEN: "bg-zinc-500/20 text-muted-foreground border-zinc-500/30",
  ANALYZING: "bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse",
  PR_READY: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  MERGED: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  REJECTED: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  FAILED: "bg-red-500/20 text-red-300 border-red-500/40",
};

function DiffViewer({ diff }: { diff: string }) {
  const lines = diff.split("\n");
  return (
    <pre className="max-h-96 overflow-auto rounded-2xl border border-border bg-background p-4 font-mono text-[11px] leading-relaxed">
      {lines.map((line, i) => {
        const cls = line.startsWith("+") && !line.startsWith("+++")
          ? "bg-emerald-500/15 text-emerald-300 block px-2"
          : line.startsWith("-") && !line.startsWith("---")
            ? "bg-rose-500/15 text-rose-300 block px-2"
            : line.startsWith("@@")
              ? "text-[#F59E0B] block px-2 pt-1 font-bold"
              : "text-muted-foreground block px-2";
        return (
          <code key={i} className={cls}>
            {line || " "}
          </code>
        );
      })}
    </pre>
  );
}

export function AdminBugsClient({
  initialBugs,
}: {
  initialBugs: BugReportDTO[];
}) {
  const [bugs, setBugs] = useState<BugReportDTO[]>(initialBugs);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialBugs[0]?.id ?? null
  );
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  const selected = bugs.find((b) => b.id === selectedId) ?? null;

  const handleApprove = (bug: BugReportDTO) => {
    if (
      !window.confirm(
        `Approuver et merger la PR #${bug.prNumber} sur main ? Cela déclenchera le déploiement Vercel.`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await approveAndMergeBugFix(bug.id);
      if (res.success) {
        setBugs((prev) =>
          prev.map((b) => (b.id === bug.id ? { ...b, status: "MERGED" } : b))
        );
        setFeedback("PR mergée avec succès — déploiement en cours.");
      } else {
        setFeedback(res.error ?? "Erreur lors du merge.");
      }
    });
  };

  const handleReject = (bug: BugReportDTO) => {
    if (
      !window.confirm(
        `Refuser ce correctif, fermer la PR et supprimer la branche ${bug.branchName ?? ""} ?`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await rejectBugFix(bug.id);
      if (res.success) {
        setBugs((prev) =>
          prev.map((b) => (b.id === bug.id ? { ...b, status: "REJECTED" } : b))
        );
        setFeedback("PR fermée et branche supprimée.");
      } else {
        setFeedback(res.error ?? "Erreur lors du rejet.");
      }
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Liste des bugs */}
      <div className="lg:col-span-4 space-y-2.5">
        {bugs.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
            <Bug className="mx-auto mb-2 h-8 w-8 text-amber-500/30" />
            Aucun bug signalé pour le moment.
          </div>
        ) : (
          bugs.map((bug) => (
            <button
              key={bug.id}
              type="button"
              onClick={() => {
                setSelectedId(bug.id);
                setFeedback(null);
              }}
              className={`w-full text-left rounded-2xl border p-4 transition cursor-pointer ${
                bug.id === selectedId
                  ? "border-[#F59E0B] bg-card"
                  : "border-border bg-card hover:border-white/15"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                    STATUS_BADGES[bug.status]
                  }`}
                >
                  {bug.status}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {format(new Date(bug.createdAt), "dd MMM HH:mm", { locale: fr })}
                </span>
              </div>
              <p className="mt-2 truncate text-sm font-bold text-foreground">
                {bug.title}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {bug.pageUrl}
              </p>
            </button>
          ))
        )}
      </div>

      {/* Vue détaillée + Diff Viewer */}
      <div className="lg:col-span-8">
        {selected ? (
          <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                      STATUS_BADGES[selected.status]
                    }`}
                  >
                    {selected.status}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    #{selected.id.slice(-6)}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-extrabold text-foreground">
                  {selected.title}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selected.pageUrl} · {selected.viewport ?? "Viewport inconnu"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selected.prUrl && (
                  <a
                    href={selected.prUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground hover:border-amber-500/40"
                  >
                    <GitPullRequest className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>PR #{selected.prNumber}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {selected.previewUrl && (
                  <a
                    href={selected.previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-[#F59E0B]"
                  >
                    <span>Preview Vercel</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Contexte utilisateur */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Description utilisateur
              </p>
              <p className="text-sm text-foreground whitespace-pre-line">
                {selected.description}
              </p>
            </div>

            {Array.isArray(selected.consoleErrors) &&
              selected.consoleErrors.length > 0 && (
                <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                    <Terminal className="h-3.5 w-3.5" />
                    <span>Erreurs Console capturées</span>
                  </p>
                  <pre className="max-h-36 overflow-auto font-mono text-[11px] text-rose-200">
                    {JSON.stringify(selected.consoleErrors, null, 2)}
                  </pre>
                </div>
              )}

            {/* Diagnostic IA */}
            {selected.aiSummary && (
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Diagnostic IA</span>
                </p>
                <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">
                  {selected.aiSummary}
                </p>
              </div>
            )}

            {/* Visionneuse Diff */}
            {selected.aiPatchDiff && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Patch proposé ({selected.branchName})
                </p>
                <DiffViewer diff={selected.aiPatchDiff} />
              </div>
            )}

            {feedback && (
              <p className="text-xs font-bold text-[#F59E0B]">{feedback}</p>
            )}

            {/* Actions SUPER_ADMIN */}
            {selected.status === "PR_READY" && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleReject(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Refuser &amp; Fermer</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleApprove(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Approuver &amp; Merger</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-12 text-center text-xs text-muted-foreground">
            Sélectionnez un signalement pour inspecter le diagnostic et le diff.
          </div>
        )}
      </div>
    </div>
  );
}
