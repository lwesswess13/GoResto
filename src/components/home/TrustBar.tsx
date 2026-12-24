import { QrCode, ShieldCheck, Coins } from "lucide-react";

const TRUST_ITEMS = [
  {
    icon: QrCode,
    title: "Confirmation instantanée",
    subtitle: "Pass QR sur votre téléphone",
  },
  {
    icon: ShieldCheck,
    title: "Avis vérifiés",
    subtitle: "Uniquement après une vraie visite",
  },
  {
    icon: Coins,
    title: "GoPoints",
    subtitle: "Gagnez des points à chaque table honorée",
  },
];

export function TrustBar() {
  return (
    <section
      aria-label="Engagements GoResto"
      className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-amber-500/10 bg-card p-6 sm:grid-cols-3 sm:gap-6 sm:p-7">
        {TRUST_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 text-[#F59E0B]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  {item.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
