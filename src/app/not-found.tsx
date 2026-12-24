import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#D94E28]">
          404
        </p>
        <h1 className="text-2xl font-black tracking-tight">Page introuvable</h1>
        <p className="text-xs text-[var(--muted-foreground)]">
          Cette page n&apos;existe pas ou a été déplacée.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold transition-colors"
          >
            Accueil
          </Link>
          <Link
            href="/restaurants"
            className="px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--muted)] text-xs font-semibold transition-colors"
          >
            Restaurants à Alger
          </Link>
        </div>
      </div>
    </div>
  );
}
