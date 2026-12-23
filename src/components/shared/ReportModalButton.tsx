"use client";

import { useState, useTransition } from "react";
import { ReportCategory, ReportReporterType } from "@prisma/client";
import { submitReportAction } from "@/modules/reports/actions";
import { Flag, X, Loader2, CheckCircle2 } from "lucide-react";

interface ReportModalButtonProps {
  reporterType: ReportReporterType;
  restaurantId?: string | null;
  restaurantName?: string | null;
  defaultCategory?: ReportCategory;
  buttonLabel?: string;
  buttonClassName?: string;
  defaultName?: string;
  defaultEmail?: string;
}

const CATEGORY_OPTIONS: { value: ReportCategory; label: string }[] = [
  { value: "RESERVATION_ISSUE", label: "Problème de réservation / table" },
  { value: "BILLING_DISPUTE", label: "Litige addition / paiement" },
  { value: "ABUSE_OR_FAKE_REVIEW", label: "Abus / Faux avis / No-show" },
  { value: "HYGIENE_OR_QUALITY", label: "Hygiène / Qualité de service" },
  { value: "TECHNICAL_BUG", label: "Bug technique (POS / App)" },
  { value: "SUSPENSION_APPEAL", label: "Contestation / Réexamen dossier" },
  { value: "OTHER", label: "Autre signalement" },
];

export function ReportModalButton({
  reporterType,
  restaurantId = null,
  restaurantName = null,
  defaultCategory = "OTHER",
  buttonLabel = "Signaler un problème",
  buttonClassName = "",
  defaultName = "",
  defaultEmail = "",
}: ReportModalButtonProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportCategory>(defaultCategory);
  const [reporterName, setReporterName] = useState(defaultName);
  const [reporterPhone, setReporterPhone] = useState("");
  const [reporterEmail, setReporterEmail] = useState(defaultEmail);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await submitReportAction({
        reporterType,
        category,
        restaurantId,
        reporterName,
        reporterPhone,
        reporterEmail,
        subject,
        description,
      });

      if (!res.success) {
        setError(res.error ?? "Erreur lors de l'envoi.");
        return;
      }

      setSentId(res.reportId ?? "OK");
      setSubject("");
      setDescription("");
    });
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
          buttonClassName ||
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-rose-500 text-xs font-bold text-[var(--muted-foreground)] hover:text-rose-500 transition-colors"
        }
      >
        <Flag className="h-3.5 w-3.5" />
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 text-left">
          <div className="bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[#D94E28]" />
                  {buttonLabel}
                </h3>
                {restaurantName && (
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                    Concernant : <span className="font-bold">{restaurantName}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-xl bg-[var(--input-bg)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sentId ? (
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-extrabold">
                  Signalement transmis à l&apos;équipe GoResto !
                </p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Ticket #{sentId.slice(0, 8).toUpperCase()} — Notre administration va l&apos;examiner rapidement.
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block font-bold mb-1">Catégorie</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ReportCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] font-semibold"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Votre nom *</label>
                    <input
                      type="text"
                      required
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Nom complet"
                      className="w-full px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Téléphone (WhatsApp)</label>
                    <input
                      type="tel"
                      value={reporterPhone}
                      onChange={(e) => setReporterPhone(e.target.value)}
                      placeholder="0550 12 34 56"
                      className="w-full px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold mb-1">Email (optionnel)</label>
                  <input
                    type="email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    placeholder="exemple@email.com"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Objet *</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Résumé court du problème"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]"
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1">Détails *</label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Expliquez la situation avec un maximum de détails (date, heure, table, etc.)..."
                    className="w-full p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--border)] font-bold"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Envoyer le signalement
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
