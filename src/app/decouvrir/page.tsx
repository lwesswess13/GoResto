import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { Sparkles } from "lucide-react";
import { ClubDzExperience } from "@/components/gamification/ClubDzExperience";

export const metadata: Metadata = {
  title: "Découvrir — Club DZ & Listes Gourmandes",
  description:
    "Explorez les sélections de restaurants d'Alger, le Passeport Gourmand et les tables secrètes du Club DZ.",
};

export const dynamic = "force-dynamic";

export default async function DecouvrirPage() {
  const session = await auth();
  const userId = session?.user?.id ?? null;

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Hero */}
        <header className="space-y-1.5 border-b border-[var(--border)] pb-5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[#D94E28]" />
            Club DZ
          </h1>
          <p className="text-sm text-[var(--muted-foreground)] max-w-2xl">
            Tables secrètes, roulette El Destin, passeport gourmand et sélections de la communauté.
          </p>
        </header>

        <ClubDzExperience userId={userId} />
      </div>
    </main>
  );
}
