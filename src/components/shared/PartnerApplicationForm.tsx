"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { submitPartnerApplication } from "@/modules/auth/partner-actions";
import {
  Building2,
  User,
  FileCheck,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
} from "lucide-react";

interface CommuneItem {
  id: number;
  nameFr: string;
  wilayaName: string;
  wilayaCode: string;
}

export function PartnerApplicationForm({
  communes,
  kybUploadToken,
}: {
  communes: CommuneItem[];
  kybUploadToken: string;
}) {
  const [idCardUrl, setIdCardUrl] = useState("");
  const [tradeRegisterUrl, setTradeRegisterUrl] = useState("");
  const [uploadingId, setUploadingId] = useState(false);
  const [uploadingRc, setUploadingRc] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleFileUpload = async (file: File, type: "ID" | "RC") => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("scope", "kyb");
    formData.append("kybToken", kybUploadToken);

    if (type === "ID") setUploadingId(true);
    if (type === "RC") setUploadingRc(true);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.success && data.url) {
        if (type === "ID") setIdCardUrl(data.url);
        if (type === "RC") setTradeRegisterUrl(data.url);
      } else {
        alert(data.error || "Erreur de téléversement");
      }
    } catch {
      alert("Erreur de connexion lors de l'envoi du document");
    } finally {
      if (type === "ID") setUploadingId(false);
      if (type === "RC") setUploadingRc(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusFeedback(null);

    if (!idCardUrl || !tradeRegisterUrl) {
      setStatusFeedback({
        type: "error",
        text: "Veuillez téléverser la pièce d'identité du gérant ET le registre de commerce pour continuer.",
      });
      return;
    }

    const form = new FormData(e.currentTarget);
    form.append("idCardUrl", idCardUrl);
    form.append("tradeRegisterUrl", tradeRegisterUrl);

    startTransition(async () => {
      const res = await submitPartnerApplication(form);
      if (res.success) {
        setStatusFeedback({ type: "success", text: res.message || "Dossier envoyé avec succès !" });
      } else {
        setStatusFeedback({ type: "error", text: res.error || "Erreur lors de l'enregistrement." });
      }
    });
  };

  if (statusFeedback?.type === "success") {
    return (
      <div className="p-8 bg-emerald-500/10 border border-emerald-500/30 rounded-3xl text-center space-y-4">
        <div className="h-14 w-14 bg-emerald-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-md">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
          Dossier Transmis à l&apos;Administration GoResto
        </h2>
        <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto leading-relaxed">
          Votre demande d&apos;inscription a bien été enregistrée. L&apos;équipe GoResto procède actuellement à la vérification de vos pièces justificatives. Vous recevrez une notification par e-mail et téléphone dès l&apos;approbation de votre compte.
        </p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 bg-[#D94E28] text-white text-xs font-bold rounded-xl hover:bg-[#B83D1B] transition-colors"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 bg-[var(--card)] border border-[var(--border)] p-6 sm:p-8 rounded-3xl shadow-xs">
      {statusFeedback?.type === "error" && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{statusFeedback.text}</span>
        </div>
      )}

      {/* SECTION 1 : INFORMATIONS PERSONNELLES DU GÉRANT */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <User className="h-5 w-5 text-[#D94E28]" />
          <h2 className="text-base font-bold">1. Identité du Propriétaire / Gérant Légal</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Nom et prénom complets *</label>
            <input
              type="text"
              name="managerName"
              required
              placeholder="Ex: Karim Benali"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">N° de CNI / Passeport Biométrique *</label>
            <input
              type="text"
              name="managerNationalId"
              required
              placeholder="Ex: 11029384756..."
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Numéro de téléphone personnel (Algérie) *</label>
            <input
              type="tel"
              name="managerPhone"
              required
              placeholder="Ex: 0555123456"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Adresse e-mail professionnelle (identifiant de connexion) *</label>
            <input
              type="email"
              name="managerEmail"
              required
              placeholder="Ex: gerant@monrestaurant.dz"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">Mot de passe pour votre futur cockpit GoResto *</label>
            <div className="relative max-w-md">
              <input
                type="password"
                name="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="••••••••••••"
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
              />
              <Lock className="h-4 w-4 text-[var(--muted-foreground)] absolute right-3 top-3" />
            </div>
            <span className="text-[10px] text-[var(--muted-foreground)] mt-1 block">
              Minimum 8 caractères pour sécuriser votre accès pro.
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 2 : ÉTABLISSEMENT & REGISTRE DU COMMERCE */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <Building2 className="h-5 w-5 text-[#D94E28]" />
          <h2 className="text-base font-bold">2. Informations Commerciales de l&apos;Établissement</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Nom commercial de l&apos;enseigne *</label>
            <input
              type="text"
              name="restaurantName"
              required
              placeholder="Ex: Le Bardo"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Raison sociale légale (statuts société / nom RC) *</label>
            <input
              type="text"
              name="legalBusinessName"
              required
              placeholder="Ex: SARL LE BARDO GOURMET"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Numéro du Registre de Commerce (RC) *</label>
            <input
              type="text"
              name="tradeRegisterNumber"
              required
              placeholder="Ex: 16/00-1234567B22"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Téléphone public du restaurant *</label>
            <input
              type="tel"
              name="restaurantPhone"
              required
              placeholder="Ex: 023456789 ou 0550..."
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Wilaya</label>
              <input
                type="text"
                value="16 - Alger"
                disabled
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)] font-semibold cursor-not-allowed"
              />
              <p className="text-[11px] text-[var(--muted-foreground)] mt-1">
                Service actuellement ouvert uniquement aux établissements situés à Alger.
              </p>
            </div>

            <div>
              <label className="block font-semibold mb-1">Quartier / Commune (Alger) *</label>
              <select
                name="communeId"
                required
                defaultValue=""
                className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
              >
                <option value="" disabled>Sélectionnez votre commune...</option>
                {communes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Adresse physique exacte *</label>
            <input
              type="text"
              name="address"
              required
              placeholder="Ex: 14 Rue Djenane El Malik, Hydra"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)]"
            />
          </div>
        </div>
      </div>

      {/* SECTION 3 : PIÈCES JUSTIFICATIVES OBLIGATOIRES */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <FileCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold">3. Pièces Justificatives (Téléversement sécurisé)</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Pièce d'identité */}
          <div className="p-4 border-2 border-dashed border-[var(--border)] rounded-2xl bg-[var(--input-bg)] text-xs space-y-2">
            <span className="font-bold block">Pièce d&apos;identité du Gérant (CNI / Passeport) *</span>
            <p className="text-[11px] text-[var(--muted-foreground)]">Format JPG, PNG ou PDF lisible recto-verso.</p>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[var(--card)] hover:bg-[var(--border)] border border-[var(--border)] rounded-xl cursor-pointer font-semibold transition-colors mt-2">
              {uploadingId ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#D94E28]" />
              ) : idCardUrl ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <UploadCloud className="h-4 w-4 text-[#D94E28]" />
              )}
              <span>{uploadingId ? "Téléversement..." : idCardUrl ? "Pièce d'identité importée !" : "Sélectionner le document"}</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, "ID");
                }}
                className="hidden"
              />
            </label>
          </div>

          {/* Registre de commerce */}
          <div className="p-4 border-2 border-dashed border-[var(--border)] rounded-2xl bg-[var(--input-bg)] text-xs space-y-2">
            <span className="font-bold block">Photo / Scan du Registre de Commerce (RC) *</span>
            <p className="text-[11px] text-[var(--muted-foreground)]">Document officiel certifié délivré par le CNRC.</p>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[var(--card)] hover:bg-[var(--border)] border border-[var(--border)] rounded-xl cursor-pointer font-semibold transition-colors mt-2">
              {uploadingRc ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#D94E28]" />
              ) : tradeRegisterUrl ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <UploadCloud className="h-4 w-4 text-[#D94E28]" />
              )}
              <span>{uploadingRc ? "Téléversement..." : tradeRegisterUrl ? "Registre de commerce importé !" : "Sélectionner le document"}</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f, "RC");
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending || uploadingId || uploadingRc}
        className="w-full py-3.5 bg-[#D94E28] hover:bg-[#B83D1B] text-white font-extrabold text-sm rounded-2xl transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Enregistrement et vérification du dossier...</span>
          </>
        ) : (
          <span>Soumettre mon dossier de restaurateur partenaire</span>
        )}
      </button>
    </form>
  );
}
