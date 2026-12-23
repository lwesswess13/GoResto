import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const BENTO_COLLECTIONS = {
  sea: {
    title: "Bord de mer & Poissons",
    subtitle: "La Madrague, Aïn Benian, Club des Pins",
    href: "/restaurants?tag=Vue%20mer",
    imageUrl:
      "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1000&q=80",
    fallbackBg: "bg-[#1E332A]",
  },
  algerian: {
    title: "Cuisine Algérienne",
    subtitle: "Sidi Yahia, Kouba",
    href: "/restaurants?tag=Algérien",
    imageUrl:
      "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80",
    fallbackBg: "bg-[#3B1F19]",
  },
  business: {
    title: "Déjeuners d'Affaires",
    subtitle: "Hydra, Val d'Hydra, Ben Aknoun",
    href: "/restaurants?tag=Affaires",
    imageUrl:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
    fallbackBg: "bg-[#252420]",
  },
  cafe: {
    title: "Cafés & Brunchs",
    subtitle: "Alger-Centre, Didouche Mourad",
    href: "/restaurants?tag=Terrasse",
    imageUrl:
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1000&q=80",
    fallbackBg: "bg-[#2C2520]",
  },
};

function BentoCard({
  item,
  className = "",
}: {
  item: (typeof BENTO_COLLECTIONS)[keyof typeof BENTO_COLLECTIONS];
  className?: string;
}) {
  return (
    <Link
      href={item.href}
      className={`group relative overflow-hidden rounded-xl border border-[#E6E2DA] dark:border-[#2A2A27] ${item.fallbackBg} block ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.imageUrl}
        alt={item.title}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-3 text-white">
        <div className="space-y-1">
          <h3 className="text-lg sm:text-xl font-bold tracking-tight">
            {item.title}
          </h3>
          <p className="text-xs text-white/80 font-medium">{item.subtitle}</p>
        </div>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm text-white group-hover:bg-[#D94E28] transition-colors shrink-0">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}

export function CuratedCollections() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:py-24 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4 mb-8">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B] dark:text-[#F4F4F0]">
          Explorer par ambiance
        </h2>
        <Link
          href="/restaurants"
          className="text-xs font-bold text-[#D94E28] hover:underline shrink-0"
        >
          Toutes les adresses
        </Link>
      </div>

      {/* Bento Grid Asymétrique */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-[460px]">
        {/* Grande carte verticale gauche */}
        <BentoCard
          item={BENTO_COLLECTIONS.sea}
          className="lg:col-span-4 min-h-[240px] lg:h-full"
        />

        {/* 2 cartes empilées au centre */}
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 gap-5 lg:h-full">
          <BentoCard
            item={BENTO_COLLECTIONS.algerian}
            className="min-h-[210px] lg:h-full"
          />
          <BentoCard
            item={BENTO_COLLECTIONS.business}
            className="min-h-[210px] lg:h-full"
          />
        </div>

        {/* Grande carte verticale droite */}
        <BentoCard
          item={BENTO_COLLECTIONS.cafe}
          className="lg:col-span-4 min-h-[240px] lg:h-full"
        />
      </div>
    </section>
  );
}
