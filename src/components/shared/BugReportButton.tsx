"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bug, X, Send, Loader2, CheckCircle2 } from "lucide-react";

interface CapturedConsoleError {
  type: "error" | "unhandledrejection";
  message: string;
  source?: string;
  timestamp: string;
}

interface BugReportButtonProps {
  variant?: "footer" | "pro";
}

export function BugReportButton({ variant = "footer" }: BugReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  const [capturedErrorsCount, setCapturedErrorsCount] = useState(0);
  const errorsBufferRef = useRef<CapturedConsoleError[]>([]);

  useEffect(() => {
    const pushErr = (entry: CapturedConsoleError) => {
      errorsBufferRef.current = [
        entry,
        ...errorsBufferRef.current,
      ].slice(0, 10);
      setCapturedErrorsCount(errorsBufferRef.current.length);
    };

    const onError = (event: ErrorEvent) => {
      pushErr({
        type: "error",
        message: String(event.message || "Unknown JS error").slice(0, 400),
        source: event.filename
          ? `${event.filename}:${event.lineno}:${event.colno}`
          : undefined,
        timestamp: new Date().toISOString(),
      });
    };

    const onRejection = (event: PromiseRejectionEvent) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : String(event.reason ?? "Unhandled promise rejection");
      pushErr({
        type: "unhandledrejection",
        message: reason.slice(0, 400),
        timestamp: new Date().toISOString(),
      });
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 5) {
      setError("Décrivez brièvement le problème (min. 5 caractères).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/bug-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || description.trim().slice(0, 70),
          description: description.trim(),
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
          consoleErrors: errorsBufferRef.current,
          userAgent:
            typeof navigator !== "undefined" ? navigator.userAgent : undefined,
          viewport:
            typeof window !== "undefined"
              ? `${window.innerWidth}x${window.innerHeight}`
              : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error ?? "Impossible d'envoyer le signalement.");
      } else {
        setSentId(data.bugId ?? "OK");
        setTitle("");
        setDescription("");
      }
    } catch {
      setError("Erreur réseau lors de l'envoi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSentId(null);
          setError(null);
          setOpen(true);
        }}
        className={
          variant === "pro"
            ? "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border border-amber-500/25 bg-amber-500/10 hover:bg-amber-500/20 text-[#F59E0B] text-xs font-bold transition-colors cursor-pointer"
            : "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:border-amber-500/40 hover:text-[#F59E0B] transition-colors cursor-pointer"
        }
      >
        <Bug className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
        <span>Signaler un bug</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Signaler un bug"
        >
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-5 text-foreground shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Bug className="h-4 w-4 text-[#F59E0B]" />
                <h2 className="text-sm font-extrabold">Signaler un bug</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-muted-foreground hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sentId ? (
              <div className="py-4 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <p className="text-sm font-bold">
                  Signalement #{sentId.slice(-6)} envoyé !
                </p>
                <p className="text-xs text-muted-foreground">
                  Les erreurs techniques de cette page ont été jointes pour
                  l&apos;analyse automatique.
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2 text-xs font-extrabold text-[#0F0E0D]"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted-foreground">
                    Titre court (optionnel)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Bouton réserver bloqué sur mobile"
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-[#A8A095]/50 focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-muted-foreground">
                    Qu&apos;est-ce qui a buggé ?
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez ce que vous avez fait et ce qui s'est passé…"
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-[#A8A095]/50 focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                {capturedErrorsCount > 0 && (
                  <p className="text-[11px] text-amber-300/80">
                    {capturedErrorsCount} erreur(s) console capturée(s)
                    automatiquement.
                  </p>
                )}

                {error && <p className="text-xs text-red-400">{error}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-4 py-2 text-xs font-extrabold text-[#0F0E0D] disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Envoyer</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
