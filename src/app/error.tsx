"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-4">
        <h1 className="text-xl font-black tracking-tight">Une erreur est survenue</h1>
        <p className="text-xs text-[var(--muted-foreground)]">
          Impossible d&apos;afficher cette page pour le moment.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Réessayer
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold transition-colors"
          >
            Accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
