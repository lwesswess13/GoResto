const STEPS = [
  {
    number: "01",
    title: "Choisissez votre créneau",
    description:
      "Sélectionnez un quartier d'Alger, le nombre de couverts et l'horaire disponible en direct.",
  },
  {
    number: "02",
    title: "Recevez votre confirmation",
    description:
      "Votre table est bloquée instantanément avec votre référence et votre pass QR.",
  },
  {
    number: "03",
    title: "Réglez sur place",
    description:
      "Aucune empreinte bancaire demandée. Payez votre addition au restaurant en espèces, CIB ou Edahabia.",
  },
];

export function ExperienceSteps() {
  return (
    <section className="border-y border-[var(--border)] bg-[var(--card)]/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--foreground)]">
            Comment ça marche
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {STEPS.map((item) => (
            <div
              key={item.number}
              className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 space-y-3"
            >
              <span className="font-mono text-xs font-bold tabular-nums text-[#D94E28]">
                {item.number}
              </span>
              <h3 className="text-base font-bold text-[var(--foreground)]">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
