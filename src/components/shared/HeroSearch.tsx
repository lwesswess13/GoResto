"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, ArrowRight } from "lucide-react";

export function HeroSearch() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      router.push(`/restaurants?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      router.push("/restaurants");
    }
  };

  return (
    <form
      onSubmit={handleSearch}
      className="mt-8 flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-lg sm:flex-row sm:items-center text-[var(--foreground)]"
    >
      <div className="flex flex-1 items-center gap-2.5 px-3">
        <Search className="h-4 w-4 text-[var(--muted-foreground)] shrink-0" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Restaurant, spécialité ou quartier..."
          className="w-full bg-transparent text-xs sm:text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted-foreground)]"
        />
      </div>

      <div className="h-px w-full bg-[var(--border)] sm:h-8 sm:w-px" />

      <div className="flex items-center gap-2 px-3 text-xs sm:text-sm text-[var(--muted-foreground)]">
        <MapPin className="h-4 w-4 text-[#D94E28] shrink-0" />
        <span className="font-medium text-[var(--foreground)]">Alger</span>
      </div>

      <button
        type="submit"
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#B83D1B] shrink-0"
      >
        <span>Explorer</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
