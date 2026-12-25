import type { Metadata } from "next";
import { Mail, Phone, MapPin } from "lucide-react";
import { ReportModalButton } from "@/components/shared/ReportModalButton";
import { ContactFormClient } from "@/components/shared/ContactFormClient";

export const metadata: Metadata = {
  title: "Contact & Assistance",
  description:
    "Contactez l'équipe GoResto à Alger pour toute question sur une réservation ou un partenariat.",
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight">Contact & Assistance</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            Une question sur une réservation ou un partenariat ? Notre équipe basée à Alger est à votre écoute.
          </p>
        </div>

        <ContactFormClient />

        <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold">Envoyer un signalement ou ticket support</h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-1">
              Transmis directement à l&apos;administration GoResto (suivi client ou restaurateur).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ReportModalButton
              reporterType="CUSTOMER"
              buttonLabel="Je suis Client"
              buttonClassName="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold transition-colors"
            />
            <ReportModalButton
              reporterType="RESTAURATEUR"
              buttonLabel="Je suis Restaurateur"
              buttonClassName="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold border border-[var(--border)] transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-2">
            <Phone className="h-5 w-5 text-[#D94E28]" />
            <h3 className="font-bold text-sm">Téléphone</h3>
            <p className="text-[var(--muted-foreground)]">Du dimanche au jeudi, de 9h à 18h</p>
            <p className="font-mono font-bold text-[var(--foreground)]">+213 (0) 23 45 67 89</p>
          </div>

          <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-2">
            <Mail className="h-5 w-5 text-[#D94E28]" />
            <h3 className="font-bold text-sm">E-mail</h3>
            <p className="text-[var(--muted-foreground)]">Réponse sous 24 heures ouvrées</p>
            <p className="font-mono font-bold text-[#D94E28]">contact@goresto.dz</p>
          </div>

          <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-2 sm:col-span-2">
            <MapPin className="h-5 w-5 text-[#D94E28]" />
            <h3 className="font-bold text-sm">Bureaux</h3>
            <p className="text-[var(--muted-foreground)]">
              GoResto Algérie — Rue Didouche Mourad, Alger-Centre, Wilaya d&apos;Alger.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
