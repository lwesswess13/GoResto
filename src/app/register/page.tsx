"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { registerUser } from "@/modules/auth/actions";
import { AlertCircle, Loader2 } from "lucide-react";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await registerUser(formData);
      if (res.success) {
        router.push("/login?registered=true");
      } else {
        setError(res.error ?? "Une erreur est survenue.");
      }
    });
  };

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-xs space-y-6 text-[var(--foreground)]">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex justify-center mb-2">
            <GoRestoLogo size="lg" />
          </Link>
          <h1 className="text-xl font-extrabold text-[var(--foreground)]">Créer un compte</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            Rejoignez GoResto pour réserver instantanément vos tables.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[var(--foreground)] mb-1">Nom complet *</label>
            <input
              type="text"
              name="name"
              required
              placeholder="Ex: Sofiane Boukhalfa"
              className="w-full px-3 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[#D94E28] transition-colors"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--foreground)] mb-1">Email *</label>
            <input
              type="email"
              name="email"
              required
              placeholder="nom@exemple.com"
              className="w-full px-3 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[#D94E28] transition-colors"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--foreground)] mb-1">Téléphone mobile (+213) *</label>
            <input
              type="tel"
              name="phone"
              required
              placeholder="0550123456"
              className="w-full px-3 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[#D94E28] transition-colors"
            />
          </div>

          <div>
            <label className="block font-semibold text-[var(--foreground)] mb-1">Mot de passe *</label>
            <input
              type="password"
              name="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="6 caractères minimum"
              className="w-full px-3 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[#D94E28] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-3 bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Création du compte...</span>
              </>
            ) : (
              <span>S&apos;inscrire</span>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-[var(--muted-foreground)]">
          Vous avez déjà un compte ?{" "}
          <Link href="/login" className="font-semibold text-[#D94E28] hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}
