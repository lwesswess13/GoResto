import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Politique de Confidentialité",
  description:
    "Politique de confidentialité et protection des données personnelles (Loi 18-07) sur GoResto Algérie.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6 text-xs text-[var(--muted-foreground)] leading-relaxed">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--foreground)]">
          Politique de Confidentialité
        </h1>
        <p className="italic text-[11px]">Conforme à la législation algérienne relative à la protection des données personnelles (Loi 18-07).</p>

        <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-3 text-[var(--foreground)]">
          <h2 className="text-sm font-bold">1. Données collectées</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Nous collectons uniquement les informations nécessaires au traitement de vos réservations : nom, numéro de téléphone mobile (+213) et adresse e-mail. Aucune donnée bancaire n&apos;est stockée sur nos serveurs.
          </p>
        </section>

        <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-3 text-[var(--foreground)]">
          <h2 className="text-sm font-bold">2. Utilisation des données</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Vos coordonnées sont transmises uniquement au restaurant concerné afin de vous accueillir et de confirmer votre venue. Elles ne sont ni revendues ni cédées à des tiers.
          </p>
        </section>
      </div>
    </div>
  );
}
