import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const PRO_HIGHLIGHTS = [
  "Cahier de réservation & plan de salle tactile",
  "Menu QR bilingue FR/AR",
  "Caisse POS hors-ligne & écran cuisine KDS",
  "Zéro commission par couvert",
];

export function PartnerB2BBanner() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:py-24 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#121211] text-[#FAF8F5] border border-[#2A2A27] p-7 sm:p-12 lg:p-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Colonne gauche : Accroche & bénéfices */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#D94E28]">
                Espace restaurateur
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-[#FAF8F5]">
                Vous gérez un restaurant à Alger ?
              </h2>
              <p className="text-sm text-[#A19E95] leading-relaxed">
                Pilotez votre salle, vos réservations et votre caisse sur un seul écran.
              </p>
            </div>

            <ul className="space-y-3">
              {PRO_HIGHLIGHTS.map((label) => (
                <li
                  key={label}
                  className="flex items-center gap-3 text-sm font-medium text-[#FAF8F5]/90"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#2C4A3E] text-white shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/devenir-partenaire"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D94E28] hover:bg-[#B83D1B] px-6 py-3.5 text-sm font-bold text-white transition-colors"
              >
                <span>Inscrire mon établissement</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/comment-ca-marche"
                className="inline-flex items-center justify-center rounded-lg border border-[#2A2A27] hover:bg-[#1A1A18] px-5 py-3.5 text-xs font-semibold text-[#FAF8F5] transition-colors"
              >
                En savoir plus
              </Link>
            </div>
          </div>

          {/* Colonne droite : Prévisualisation UI Cockpit Pro */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#2A2A27] bg-[#1A1A18] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#2A2A27] pb-3 text-xs">
                <span className="font-bold text-[#FAF8F5]">Service du soir • Alger</span>
                <span className="tabular-nums font-medium text-[#A19E95]">
                  18/22 tables occupées
                </span>
              </div>

              {/* Mini plan de salle */}
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#4A7C68]/50 bg-[#2C4A3E]/35 p-3 space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>T01</span>
                    <span className="text-[10px] font-semibold text-[#68A88E]">Libre</span>
                  </div>
                  <p className="text-[11px] text-[#A19E95] tabular-nums">4 couverts</p>
                </div>

                <div className="rounded-xl border border-[#D94E28]/50 bg-[#D94E28]/20 p-3 space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>T02</span>
                    <span className="text-[10px] font-semibold text-[#D94E28]">Occupée</span>
                  </div>
                  <p className="text-[11px] text-[#A19E95] tabular-nums">20:00 • 2 p.</p>
                </div>

                <div className="rounded-xl border border-[#4A7C68]/50 bg-[#2C4A3E]/35 p-3 space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>T03</span>
                    <span className="text-[10px] font-semibold text-[#68A88E]">Libre</span>
                  </div>
                  <p className="text-[11px] text-[#A19E95] tabular-nums">6 couverts</p>
                </div>
              </div>

              {/* File de réservations du soir */}
              <div className="rounded-xl border border-[#2A2A27] bg-[#121211] divide-y divide-[#2A2A27] text-xs">
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-bold tabular-nums text-[#D94E28]">20:30</span>
                    <span className="font-semibold truncate">Amine K.</span>
                    <span className="text-[#A19E95] tabular-nums shrink-0">4 couverts</span>
                  </div>
                  <span className="rounded-lg bg-[#2C4A3E] text-white px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                    Confirmée
                  </span>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-bold tabular-nums text-[#D94E28]">21:00</span>
                    <span className="font-semibold truncate">Sarah B.</span>
                    <span className="text-[#A19E95] tabular-nums shrink-0">2 couverts</span>
                  </div>
                  <span className="rounded-lg bg-[#D94E28] text-white px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                    Arrivée
                  </span>
                </div>

                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-bold tabular-nums text-[#A19E95]">21:30</span>
                    <span className="font-semibold truncate">Yacine M.</span>
                    <span className="text-[#A19E95] tabular-nums shrink-0">5 couverts</span>
                  </div>
                  <span className="rounded-lg border border-[#2A2A27] text-[#A19E95] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                    À venir
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
