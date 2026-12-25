import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conditions Générales d'Utilisation",
  description: "Conditions Générales d'Utilisation de la plateforme GoResto Algérie.",
};

export default function CGUPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6 text-xs text-[var(--muted-foreground)] leading-relaxed">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--foreground)]">
          Conditions Générales d&apos;Utilisation (CGU)
        </h1>
        <p className="italic text-[11px]">Dernière mise à jour : 2026</p>

        <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-3 text-[var(--foreground)]">
          <h2 className="text-sm font-bold">1. Objet du Service</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            GoResto est un intermédiaire technique mettant en relation des consommateurs et des exploitants de restaurants en Algérie. La réservation est gratuite pour le client. Le paiement des repas et prestations s&apos;effectue directement auprès du restaurateur sur place.
          </p>
        </section>

        <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-3 text-[var(--foreground)]">
          <h2 className="text-sm font-bold">2. Engagements du Réservant (Politique No-Show)</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Toute table réservée immobilise la capacité de l&apos;établissement. En cas d&apos;empêchement, le client s&apos;engage à annuler sa réservation depuis son espace personnel au moins 1 heure avant le service. Tout no-show abusif répété pourra entraîner la suspension du compte.
          </p>
        </section>

        <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl space-y-3 text-[var(--foreground)]">
          <h2 className="text-sm font-bold">3. Tarifs et Menus</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Les prix des plats sont affichés en Dinars Algériens (DZD) et sont renseignés sous la responsabilité exclusive de chaque établissement partenaire.
          </p>
        </section>
      </div>
    </div>
  );
}
