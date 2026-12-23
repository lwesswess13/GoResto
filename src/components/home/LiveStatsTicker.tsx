import { CalendarCheck2, MapPinned, Zap, Star } from "lucide-react";

interface LiveStatsTickerProps {
  reservationsCount: number;
  wilayasCount: number;
  averageRating: number;
  activeRestaurantsCount: number;
}

export function LiveStatsTicker({
  reservationsCount,
  wilayasCount,
  averageRating,
  activeRestaurantsCount,
}: LiveStatsTickerProps) {
  const displayRating = averageRating > 0 ? averageRating.toFixed(1) : "4.8";
  const displayWilayas = wilayasCount > 0 ? wilayasCount : 58;

  const stats = [
    {
      icon: CalendarCheck2,
      value: `${reservationsCount.toLocaleString("fr-DZ")}+`,
      label: "Réservations traitées",
      accent: "text-[#D94E28]",
    },
    {
      icon: MapPinned,
      value: `${activeRestaurantsCount} restos • ${displayWilayas} wilayas`,
      label: "Réseau certifié DZ",
      accent: "text-blue-500",
    },
    {
      icon: Zap,
      value: "< 3 secondes",
      label: "Confirmation en direct",
      accent: "text-emerald-500",
    },
    {
      icon: Star,
      value: `${displayRating} / 5`,
      label: "Satisfaction certifiée",
      accent: "text-amber-500",
    },
  ];

  return (
    <section className="border-y border-[var(--border)] bg-[var(--card)]">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
          {stats.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-2xl p-2 sm:p-3 transition-colors"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--muted)]">
                  <Icon className={`h-5 w-5 ${item.accent}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-black text-[var(--foreground)] truncate">
                    {item.value}
                  </p>
                  <p className="text-[11px] font-medium text-[var(--muted-foreground)] truncate">
                    {item.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
