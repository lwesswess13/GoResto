import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ChefHat,
  BadgeDollarSign,
  Armchair,
  CalendarDays,
  UtensilsCrossed,
  Clock,
  Camera,
  Users,
  Settings,
  Store,
  Sparkles,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { ReportModalButton } from "@/components/shared/ReportModalButton";
import { BugReportButton } from "@/components/shared/BugReportButton";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";
import { ProSidebarWrapper } from "@/components/pro/ProSidebarWrapper";
import { OwnerCopilotDrawer } from "@/components/pro/OwnerCopilotDrawer";
import { ClickAndCollectQuickToggle } from "@/components/pro/ClickAndCollectQuickToggle";

export default async function ProLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro");
  }

  const role = session.user.role;
  if (
    role !== "RESTAURATEUR_OWNER" &&
    role !== "RESTAURATEUR_STAFF" &&
    role !== "SUPER_ADMIN"
  ) {
    redirect("/");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  const hdrs = await headers();
  const currentPathname = hdrs.get("x-pathname") ?? "";
  if (
    membership?.restaurant &&
    !membership.restaurant.isOnboarded &&
    role !== "SUPER_ADMIN" &&
    currentPathname !== "/pro/onboarding"
  ) {
    redirect("/pro/onboarding");
  }

  if (membership?.restaurant?.status === "SUSPENDED" && role !== "SUPER_ADMIN") {
    const suspensionMessage =
      membership.restaurant.rejectionReason ||
      "Votre accès professionnel a été temporairement suspendu par l'administration GoResto.";

    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl border border-rose-500/40 bg-card p-8 space-y-5 shadow-2xl">
          <div className="inline-flex p-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <span className="inline-block px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold uppercase tracking-wider">
              Établissement Suspendu
            </span>
            <h1 className="text-2xl font-black tracking-tight">
              {membership.restaurant.name}
            </h1>
          </div>
          <div className="p-4 rounded-2xl bg-background border border-rose-500/30 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Message de l&apos;administration GoResto
            </p>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">
              {suspensionMessage}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Votre fiche publique est masquée et le cockpit POS/réservations est verrouillé jusqu&apos;à régularisation.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <ReportModalButton
              reporterType="RESTAURATEUR"
              restaurantId={membership.restaurantId}
              restaurantName={membership.restaurant.name}
              defaultCategory="SUSPENSION_APPEAL"
              buttonLabel="Contester / Répondre à l'Admin"
              buttonClassName="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold transition-colors"
              defaultName={session.user.name ?? ""}
              defaultEmail={session.user.email ?? ""}
            />
            <Link
              href="/"
              className="px-4 py-2.5 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 text-foreground text-xs font-bold transition-colors"
            >
              Retour à l&apos;accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const restaurantName = membership?.restaurant?.name || "Mon Restaurant";
  const restaurantSlug = membership?.restaurant?.slug || null;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col md:flex-row transition-colors">
      {/* Barre latérale Pro (repliée sur mobile) */}
      <ProSidebarWrapper restaurantName={restaurantName}>
        <div className="space-y-6">
          <div className="space-y-2 px-3 py-2 border-b border-[var(--border)] pb-4">
            <Link href="/pro" className="inline-flex items-center">
              <span className="inline-flex sm:hidden">
                <GoRestoLogo variant="icon" size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <GoRestoLogo size="sm" />
              </span>
            </Link>
            <div className="min-w-0 space-y-1">
              <h2 className="font-bold text-xs tracking-tight truncate text-[var(--foreground)]">
                {restaurantName}
              </h2>
              {restaurantSlug && (
                <Link
                  href={`/restaurant/${restaurantSlug}`}
                  className="text-[11px] font-medium text-[#D94E28] hover:underline block"
                >
                  Voir ma fiche publique
                </Link>
              )}
            </div>
          </div>

          <nav className="space-y-1 text-xs font-semibold">
            {/* 1. OPÉRATIONS DE SALLE & COMMANDES */}
            <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] font-bold">
              Opérations de Service
            </div>

            <Link
              href="/pro"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <LayoutDashboard className="h-4 w-4 text-[#D94E28]" />
              <span>Plan de Salle Tactile</span>
            </Link>

            <Link
              href="/pro/kds"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <ChefHat className="h-4 w-4 text-amber-500" />
              <span>Écran Cuisine (KDS)</span>
            </Link>

            <Link
              href="/pro/finances"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <BadgeDollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Finances & Clôture Z</span>
            </Link>

            <Link
              href="/pro/roi"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <TrendingUp className="h-4 w-4 text-[#F59E0B]" />
              <span>ROI GoResto</span>
            </Link>

            <Link
              href="/pro/reservations"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <CalendarDays className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Réservations</span>
            </Link>

            <Link
              href="/pro/tables"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Armchair className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Configuration Tables</span>
            </Link>

            {/* 2. GESTION DU RESTAURANT */}
            <div className="px-3 pt-4 pb-1 text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] font-bold">
              Établissement
            </div>

            <Link
              href="/pro/menu"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <UtensilsCrossed className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Carte & Menus</span>
            </Link>

            <Link
              href="/pro/promotions"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Sparkles className="h-4 w-4 text-[#D94E28]" />
              <span>Offres & Promos</span>
            </Link>

            <Link
              href="/pro/photos"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Camera className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Galerie Photos</span>
            </Link>

            <Link
              href="/pro/hours"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Clock className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Horaires d&apos;Ouverture</span>
            </Link>

            <Link
              href="/pro/team"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Users className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Équipe & Droits</span>
            </Link>

            <Link
              href="/pro/settings"
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--input-bg)] transition-colors text-[var(--foreground)]"
            >
              <Settings className="h-4 w-4 text-[var(--muted-foreground)]" />
              <span>Paramètres</span>
            </Link>

            {membership?.restaurantId && (
              <div className="pt-2 space-y-2">
                <ReportModalButton
                  reporterType="RESTAURATEUR"
                  restaurantId={membership.restaurantId}
                  restaurantName={restaurantName}
                  defaultCategory="TECHNICAL_BUG"
                  buttonLabel="Signaler un problème"
                  buttonClassName="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 text-xs font-bold transition-colors"
                  defaultName={session.user.name ?? ""}
                  defaultEmail={session.user.email ?? ""}
                />
                <BugReportButton variant="pro" />
              </div>
            )}
          </nav>
        </div>

        <div className="pt-4 border-t border-[var(--border)] text-[11px] text-[var(--muted-foreground)] text-center">
          GoResto POS v2.0
        </div>
      </ProSidebarWrapper>

      {/* Contenu principal */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl overflow-x-hidden space-y-4">
        {membership?.restaurant && (
          <ClickAndCollectQuickToggle
            restaurantId={membership.restaurant.id}
            initialHasClickAndCollect={membership.restaurant.hasClickAndCollect}
            initialIsTakeawayPaused={membership.restaurant.isTakeawayPaused}
          />
        )}
        {children}
        {membership?.restaurantId &&
          (membership.role === "OWNER" ||
            membership.role === "MANAGER" ||
            role === "SUPER_ADMIN") && (
            <OwnerCopilotDrawer
              restaurantId={membership.restaurantId}
              restaurantName={restaurantName}
            />
          )}
      </main>
    </div>
  );
}
