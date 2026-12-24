import { auth, signOut } from "@/lib/auth";
import Link from "next/link";
import {
  User,
  Store,
  ShieldCheck,
  Award,
  CalendarDays,
  LogOut,
} from "lucide-react";

export async function HeaderAuth() {
  const session = await auth();
  const user = session?.user;

  if (!user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <Link
          href="/login"
          className="text-xs font-semibold text-[var(--foreground)] hover:text-[#D94E28] transition-colors px-2.5 sm:px-3 py-2 rounded-lg hover:bg-[var(--muted)] whitespace-nowrap"
        >
          Connexion
        </Link>
        <Link
          href="/devenir-partenaire"
          className="rounded-lg bg-[#D94E28] px-3 sm:px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B83D1B] whitespace-nowrap"
        >
          <span className="sm:hidden">Partenaire</span>
          <span className="hidden sm:inline">Inscrire un restaurant</span>
        </Link>
      </div>
    );
  }

  const isPro = user.role === "RESTAURATEUR_OWNER" || user.role === "RESTAURATEUR_STAFF";
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  return (
    <div className="flex items-center gap-2 sm:gap-2.5">
      {/* Raccourci vers Espace Pro si autorisé */}
      {(isPro || isAdmin) && (
        <Link
          href="/pro"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D94E28]/10 border border-[#D94E28]/25 px-3 py-1.5 text-xs font-bold text-[#D94E28] hover:bg-[#D94E28]/15 transition-colors"
        >
          <Store className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Espace Pro</span>
        </Link>
      )}

      {/* Raccourci vers Admin si autorisé */}
      {isAdmin && (
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple-500/10 border border-purple-500/20 px-3 py-1.5 text-xs font-bold text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 transition-colors"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Admin</span>
        </Link>
      )}

      {/* Raccourci Pass Fidélité */}
      <Link
        href="/account/loyalty"
        className="inline-flex items-center gap-1.5 rounded-xl bg-card border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:opacity-90 active:scale-[0.98] transition-all"
        title="Programme Fidélité"
      >
        <Award className="h-3.5 w-3.5 text-[#D94E28]" />
        <span className="hidden sm:inline">Club</span>
      </Link>

      {/* Mes Réservations */}
      <Link
        href="/account/reservations"
        className="p-2 rounded-xl text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--input-bg)] transition-colors"
        title="Mes Réservations"
      >
        <CalendarDays className="h-4 w-4" />
      </Link>

      {/* Profil Client */}
      <Link
        href="/account/profile"
        className="p-2 rounded-xl text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--input-bg)] transition-colors"
        title="Mon Compte"
      >
        <User className="h-4 w-4" />
      </Link>

      {/* Déconnexion */}
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button
          type="submit"
          className="p-2 rounded-lg text-[var(--muted-foreground)] hover:text-[#D94E28] hover:bg-[#D94E28]/10 transition-colors"
          title="Se déconnecter"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export function HeaderAuthSkeleton() {
  return (
    <div className="flex items-center gap-2">
      <div className="h-8 w-20 rounded-xl bg-[var(--input-bg)] animate-pulse" />
      <div className="h-8 w-8 rounded-xl bg-[var(--input-bg)] animate-pulse" />
    </div>
  );
}
