"use client";

import { useState, useTransition } from "react";
import { submitReportAction } from "@/modules/reports/actions";
import { CheckCircle2, Loader2 } from "lucide-react";

export function ContactFormClient() {
  const [reporterType, setReporterType] = useState<"CUSTOMER" | "RESTAURATEUR">("CUSTOMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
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
        category: "OTHER",
        reporterName: name,
        reporterEmail: email,
        reporterPhone: phone || null,
        subject,
        description,
      });
      if (res.success && res.reportId) {
        setSentId(res.reportId);
        setName("");
        setEmail("");
        setPhone("");
        setSubject("");
        setDescription("");
      } else {
        setError(res.error || "Impossible d'envoyer le message.");
      }
    });
  };

  if (sentId) {
    return (
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-6 text-center space-y-2">
        <CheckCircle2 className="h-7 w-7 text-emerald-600 mx-auto" />
        <h3 className="text-sm font-bold">Message envoyé</h3>
        <p className="text-xs text-[var(--muted-foreground)]">
          Votre demande a bien été transmise à notre équipe à Alger.
        </p>
        <button
          type="button"
          onClick={() => setSentId(null)}
          className="text-xs font-bold text-[#D94E28] hover:underline pt-1"
        >
          Envoyer un autre message
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-4 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <h2 className="text-sm font-bold">Envoyer un message</h2>
        <div className="flex gap-1.5">
          {(["CUSTOMER", "RESTAURATEUR"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setReporterType(t)}
              className={`px-3 py-1 rounded-lg font-semibold text-[11px] transition-colors ${
                reporterType === t
                  ? "bg-[#D94E28] text-white"
                  : "bg-[var(--input-bg)] border border-[var(--border)]"
              }`}
            >
              {t === "CUSTOMER" ? "Client" : "Restaurateur"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-xs text-rose-500 font-medium">{error}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold mb-1">Nom complet *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Karim Benali"
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Téléphone</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0550 12 34 56"
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold mb-1">E-mail</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nom@exemple.dz"
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Objet *</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Question sur une réservation"
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
          />
        </div>
      </div>

      <div>
        <label className="block font-semibold mb-1">Message *</label>
        <textarea
          rows={4}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Décrivez votre demande..."
          className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
      >
        {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Envoyer le message
      </button>
    </form>
  );
}
