"use client";

import { useState, useTransition, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, Clock, CheckCircle2, Loader2 } from "lucide-react";

interface LoginFormProps {
  callbackUrl?: string;
}

function LoginFormInternal({ callbackUrl: propCallbackUrl }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = propCallbackUrl || searchParams.get("callbackUrl");
  const justRegistered = searchParams.get("registered") === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (result?.error) {
        if (result.error.includes("PENDING_VERIFICATION")) {
          setError(
            "Votre dossier est en cours d'examen par l'administration GoResto. Votre compte sera activé dès la vérification de vos justificatifs (CNI et Registre de Commerce)."
          );
        } else if (result.error.includes("SUSPENDED")) {
          setError("Ce compte a été suspendu par l'administration. Contactez le support.");
        } else {
          setError("Identifiants incorrects. Veuillez vérifier votre adresse email et votre mot de passe.");
        }
      } else {
        if (callbackUrl && callbackUrl !== "/") {
          router.push(callbackUrl);
        } else {
          router.push("/login");
        }
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-4">
      {justRegistered && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Compte créé avec succès ! Vous pouvez vous connecter.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs rounded-xl flex items-start gap-2.5">
          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-[var(--foreground)] mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nom@exemple.com"
            className="w-full px-3 py-2.5 border border-[var(--border)] rounded-xl bg-[var(--input-bg)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[#D94E28] transition-colors"
          />
        </div>

        <div>
          <label className="block font-semibold text-[var(--foreground)] mb-1">Mot de passe</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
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
              <span>Vérification du dossier...</span>
            </>
          ) : (
            <span>Se connecter</span>
          )}
        </button>
      </form>
    </div>
  );
}

export function LoginForm(props: LoginFormProps) {
  return (
    <Suspense fallback={<div className="text-xs text-center text-[var(--muted-foreground)]">Chargement du formulaire...</div>}>
      <LoginFormInternal {...props} />
    </Suspense>
  );
}
