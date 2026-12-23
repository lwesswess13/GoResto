"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-3">
        <h2 className="text-lg font-bold">Erreur de chargement</h2>
        <p className="text-xs text-[var(--muted-foreground)]">
          Impossible de charger cette section d&apos;administration.
        </p>
        <button
          type="button"
          onClick={reset}
          className="px-4 py-2 rounded-xl bg-[#D94E28] text-white text-xs font-bold cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    </div>
  );
}
