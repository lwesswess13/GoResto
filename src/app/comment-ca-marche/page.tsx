import Link from "next/link";
import type { Metadata } from "next";
import {
  Search,
  CalendarCheck2,
  QrCode,
  Star,
  ShieldCheck,
  Clock,
  PhoneOff,
  LayoutGrid,
  ChefHat,
  Printer,
  BadgeDollarSign,
  Sparkles,
  Store,
  ArrowRight,
  HelpCircle,
  MessageSquare,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Comment ça marche ? — GoResto Algérie",
  description:
    "Comment réserver une table gratuitement en Algérie et comment les restaurateurs gèrent leur salle, caisse POS et cuisine avec GoResto.",
};

const CUSTOMER_STEPS = [
  {
    step: "01",
    icon: Search,
    title: "Explorez & comparez en DA",
    description:
      "Filtrez par wilaya, proximité GPS (« Autour de moi »), cuisine, budget en Dinars Algériens, note certifiée ou offres exclusives.",
  },
  {
    step: "02",
    icon: CalendarCheck2,
    title: "Réservez sans carte bancaire",
    description:
      "Choisissez votre date, service (Midi/Soir) et nombre de couverts. Les créneaux sont synchronisés avec les tables réelles du restaurant.",
  },
  {
    step: "03",
    icon: QrCode,
    title: "Pass QR & Menu bilingue FR / AR",
    description:
      "Recevez votre Pass QR instantanément (partageable sur WhatsApp). À table, scannez le QR pour consulter la carte en français ou en arabe, appeler un serveur ou demander l'addition.",
  },
  {
    step: "04",
    icon: Star,
    title: "Avis certifiés & Fidélité",
    description:
      "Seuls les clients ayant réellement honoré leur réservation peuvent noter la cuisine, le service, l'ambiance et le rapport qualité/prix.",
  },
];

const PRO_FEATURES = [
  {
    icon: LayoutGrid,
    title: "Plan de Salle Tactile & Anti No-Show",
    description:
      "Visualisez les tables libres, occupées ou à nettoyer en temps réel et repérez l'historique de fiabilité des clients dès la réservation.",
  },
  {
    icon: BadgeDollarSign,
    title: "Caisse POS Offline & Ticket 80mm",
    description:
      "Prenez les commandes (sur place, à emporter, livraison), encaissez en Espèces ou CIB/Edahabia et imprimez vos tickets thermiques 80mm même si Internet coupe.",
  },
  {
    icon: ChefHat,
    title: "Écran Cuisine (KDS) Temps Réel",
    description:
      "Chaque plat part automatiquement vers la bonne station (chaud, froid, grill, pâtisserie, bar) avec suivi des temps de préparation.",
  },
  {
    icon: Printer,
    title: "Clôture Z, Stocks & Export CSV",
    description:
      "Décrémentation automatique des ingrédients, suivi du gaspillage, clôture de caisse journalière et export CSV prêt pour votre comptable.",
  },
];

const FAQS = [
  {
    q: "Est-ce que la réservation sur GoResto coûte quelque chose au client ?",
    a: "Non, c'est 100 % gratuit pour les clients. Aucune carte bancaire n'est demandée à la réservation : vous réglez directement votre addition au restaurant (en espèces ou CIB/Edahabia).",
  },
  {
    q: "Comment savoir si ma table est vraiment garantie ?",
    a: "Contrairement à un simple formulaire, GoResto verrouille une table réelle dans le planning du restaurateur dès que votre réservation est confirmée, et vous délivre un Pass QR avec code de référence.",
  },
  {
    q: "Que se passe-t-il si je dois annuler ou modifier ma venue ?",
    a: "Vous pouvez gérer vos réservations depuis votre espace « Mon compte » (/account/reservations) ou contacter directement l'établissement via WhatsApp.",
  },
  {
    q: "Comment inscrire mon restaurant sur GoResto ?",
    a: "Remplissez le formulaire sur /devenir-partenaire avec vos informations légales (Registre de Commerce et pièce d'identité). Notre équipe vérifie et active votre établissement sous 24h.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-16">
        {/* Hero */}
        <div className="text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D94E28] uppercase tracking-wider bg-[#D94E28]/10 px-3.5 py-1 rounded-full border border-[#D94E28]/20">
            <Sparkles className="h-3.5 w-3.5" />
            Guide complet GoResto Algérie
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Comment fonctionne GoResto ?
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] max-w-2xl mx-auto leading-relaxed">
            Réservation en ligne, plan de salle, menu QR et caisse POS pour l&apos;Algérie :
            sans carte bancaire pour les convives, et cockpit complet (Salle, POS, KDS,
            Finances) pour les restaurateurs.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="#convives"
              className="px-4 py-2 rounded-xl bg-[#D94E28] text-white text-xs font-extrabold hover:bg-[#B83D1B] transition-colors"
            >
              Parcours Convives
            </a>
            <a
              href="#restaurateurs"
              className="px-4 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-extrabold hover:border-[#D94E28] transition-colors"
            >
              Cockpit Restaurateurs
            </a>
          </div>
        </div>

        {/* Section 1 : Parcours Convives */}
        <section id="convives" className="space-y-6">
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#D94E28]">
              Pour les Clients
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Votre table réservée en moins de 30 secondes
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CUSTOMER_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl space-y-3 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-10 w-10 rounded-xl bg-[#D94E28]/10 text-[#D94E28] flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-lg font-black text-[var(--muted-foreground)]/40">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-base">{item.title}</h3>
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2 : Engagements */}
        <section className="bg-[var(--card)] border border-[var(--border)] p-8 rounded-3xl space-y-6 shadow-xs">
          <h2 className="text-xl font-black">Nos engagements 100 % Algérie</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
            <div className="flex items-start gap-3">
              <PhoneOff className="h-5 w-5 text-[#D94E28] shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold block text-sm text-[var(--foreground)]">
                  Zéro attente téléphonique
                </span>
                <span className="text-[var(--muted-foreground)] mt-1 block leading-relaxed">
                  Fini les lignes occupées ou les appels sans réponse en plein coup de feu.
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold block text-sm text-[var(--foreground)]">
                  Sans carte bancaire
                </span>
                <span className="text-[var(--muted-foreground)] mt-1 block leading-relaxed">
                  La réservation est gratuite. Vous réglez sur place en espèces ou CIB / Edahabia.
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold block text-sm text-[var(--foreground)]">
                  Établissements vérifiés (KYB)
                </span>
                <span className="text-[var(--muted-foreground)] mt-1 block leading-relaxed">
                  Chaque partenaire est contrôlé (Registre de Commerce et identité du gérant) avant publication.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3 : Pour les Restaurateurs */}
        <section id="restaurateurs" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#D94E28]">
                Pour les Restaurateurs
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Un Cockpit Pro complet pour piloter votre établissement
              </h2>
            </div>
            <Link
              href="/devenir-partenaire"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D94E28] hover:underline shrink-0"
            >
              <Store className="h-4 w-4" />
              Devenir partenaire →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {PRO_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl flex items-start gap-4 shadow-xs"
                >
                  <div className="p-3 rounded-2xl bg-[#D94E28]/10 text-[#D94E28] shrink-0">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-extrabold text-sm">{feat.title}</h3>
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 4 : FAQ */}
        <section className="space-y-6">
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-[#D94E28]" />
            Questions fréquentes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="bg-[var(--card)] border border-[var(--border)] p-5 rounded-2xl space-y-2"
              >
                <h3 className="font-extrabold text-sm">{item.q}</h3>
                <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA final */}
        <div className="rounded-3xl bg-zinc-950 border border-zinc-800 p-8 sm:p-10 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center sm:text-left">
            <h2 className="text-xl sm:text-2xl font-black">
              Prêt à découvrir ou équiper votre établissement ?
            </h2>
            <p className="text-xs text-zinc-400">
              Besoin d&apos;aide ? Notre équipe est joignable directement via notre page support.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white font-extrabold text-xs transition-colors"
            >
              <span>Explorer les restaurants</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/devenir-partenaire"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs transition-colors"
            >
              <span>Inscrire mon resto</span>
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-zinc-700 text-zinc-300 hover:text-white font-bold text-xs transition-colors"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Support</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
