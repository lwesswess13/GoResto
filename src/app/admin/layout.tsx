import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  LayoutDashboard,
  Store,
  MessageSquare,
  Users,
  Activity,
  ChevronRight,
  ShieldCheck,
  Flag,
  Bug,
} from "lucide-react";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col md:flex-row">
      {/* Barre latérale Command Center */}
      <aside className="w-full md:w-68 bg-zinc-900/90 text-zinc-100 border-b md:border-b-0 md:border-r border-zinc-800 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-zinc-800">
            <Link href="/" className="inline-flex items-center gap-2 mb-3">
              <span className="text-xl font-black tracking-tight text-white">
                Go<span className="text-[#D94E28]">Resto</span>
              </span>
              <span className="text-[10px] font-black bg-[#D94E28] text-white px-2 py-0.5 rounded uppercase tracking-wider">
                HQ Admin
              </span>
            </Link>

            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Command Center DZ</span>
            </div>
          </div>

          <nav className="p-3 space-y-1 text-xs font-semibold">
            <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
              Supervision Globale
            </div>

            <Link
              href="/admin"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <LayoutDashboard className="h-4 w-4 text-[#D94E28]" />
              <span>Command Center</span>
            </Link>

            <Link
              href="/admin/activity"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>Flux Live (POS & Résas)</span>
            </Link>

            <div className="px-3 pt-4 pb-1 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
              Contrôle & Gouvernance
            </div>

            <Link
              href="/admin/restaurants"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <Store className="h-4 w-4 text-amber-400" />
              <span>Restaurants & KYB</span>
            </Link>

            <Link
              href="/admin/users"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <Users className="h-4 w-4 text-blue-400" />
              <span>Utilisateurs & Rôles</span>
            </Link>

            <Link
              href="/admin/reviews"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <MessageSquare className="h-4 w-4 text-purple-400" />
              <span>Modération Avis</span>
            </Link>

            <Link
              href="/admin/reports"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <Flag className="h-4 w-4 text-rose-400" />
              <span>Signalements & Support</span>
            </Link>

            {role === "SUPER_ADMIN" && (
              <Link
                href="/admin/bugs"
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-amber-300 hover:bg-zinc-800 hover:text-amber-200 transition-colors"
              >
                <Bug className="h-4 w-4 text-amber-400" />
                <span>AI Bug-Fix PRs</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="p-4 border-t border-zinc-800 space-y-3">
          <div className="text-xs text-zinc-400">
            Opérateur connecté :
            <p className="font-bold text-white truncate mt-0.5">
              {session.user.email}
            </p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {role}
            </span>
          </div>

          <Link
            href="/"
            className="flex items-center justify-between text-xs text-zinc-400 hover:text-white transition-colors pt-2 border-t border-zinc-800"
          >
            <span>Voir le site public</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>

      {/* Contenu principal */}
      <main className="flex-1 p-6 md:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
