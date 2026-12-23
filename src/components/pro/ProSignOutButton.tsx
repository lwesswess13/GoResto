"use client";

import { useTransition } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";

export function ProSignOutButton() {
  const [isPending, startTransition] = useTransition();

  const handleSignOut = () => {
    startTransition(async () => {
      await signOut({ callbackUrl: "/login" });
    });
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={isPending}
      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[var(--muted-foreground)] hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors disabled:opacity-50"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
      ) : (
        <LogOut className="h-4 w-4" />
      )}
      <span>{isPending ? "Déconnexion..." : "Déconnexion Pro"}</span>
    </button>
  );
}
