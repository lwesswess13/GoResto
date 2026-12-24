import Link from "next/link";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";
import { BugReportButton } from "./BugReportButton";

export function Footer() {
  const currentYear = 2026;

  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)]">
      <div className="container mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">

          {/* Marque et description */}
          <div className="space-y-3 md:col-span-1">
            <Link href="/" className="inline-flex items-center">
              <GoRestoLogo size="sm" />
            </Link>
            <p className="text-xs leading-relaxed">
              Réservation de restaurants en ligne.
            </p>
          </div>

          {/* Découverte */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Restaurants
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/restaurants" className="transition-colors hover:text-[var(--primary)]">
                  Tous les restaurants
                </Link>
              </li>
              <li>
                <Link href="/restaurants?promo=1" className="transition-colors hover:text-[var(--primary)]">
                  Offres du moment
                </Link>
              </li>
            </ul>
          </div>

          {/* Professionnels */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Restaurateurs
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/devenir-partenaire" className="transition-colors hover:text-[var(--primary)]">
                  Rejoindre GoResto
                </Link>
              </li>
              <li>
                <Link href="/pro" className="transition-colors hover:text-[var(--primary)]">
                  Espace Restaurateur
                </Link>
              </li>
              <li>
                <Link href="/comment-ca-marche" className="transition-colors hover:text-[var(--primary)]">
                  Fonctionnement du service
                </Link>
              </li>
            </ul>
          </div>

          {/* Informations légales */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Informations
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/cgu" className="transition-colors hover:text-[var(--primary)]">
                  Conditions Générales d&apos;Utilisation
                </Link>
              </li>
              <li>
                <Link href="/confidentialite" className="transition-colors hover:text-[var(--primary)]">
                  Politique de Confidentialité
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-[var(--primary)]">
                  Contact & Assistance
                </Link>
              </li>
            </ul>
          </div>

        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--border)] pt-8 sm:flex-row text-xs">
          <p>© {currentYear} GoResto. Tous droits réservés.</p>
          <BugReportButton variant="footer" />
        </div>
      </div>
    </footer>
  );
}
