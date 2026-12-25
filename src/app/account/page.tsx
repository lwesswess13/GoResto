import { Suspense } from "react";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  CalendarDays,
  Clock,
  MapPin,
  ChevronRight,
  User,
  Phone,
  Mail,
  ShieldCheck,
  Loader2,
} from "lucide-react";

async function AccountContent() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      reservations: {
        take: 3,
        include: {
          restaurant: {
            include: {
              commune: true,
            },
          },
        },
        orderBy: [
          { date: "desc" },
          { time: "desc" },
        ],
      },
      _count: {
        select: {
          reservations: true,
          reviews: true,
        },
      },
    },
  });

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-1 bg-card border border-border rounded-2xl p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <div className="p-3 bg-[#D94E28]/10 text-[#D94E28] rounded-xl">
            <User className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground truncate">
              {user.name ?? "Client GoResto"}
            </h2>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mt-0.5">
              <ShieldCheck className="h-3 w-3" />
              Compte Vérifié
            </span>
          </div>
        </div>

        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{user.email ?? "Non renseigné"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span>{user.phone ?? "Non renseigné"}</span>
          </div>
        </div>

        <div className="pt-4 border-t border-border grid grid-cols-2 gap-2 text-center">
          <div className="p-2 bg-muted/50 rounded-xl border border-border">
            <span className="text-lg font-bold text-foreground">
              {user._count.reservations}
            </span>
            <span className="block text-[10px] text-muted-foreground">
              Réservations
            </span>
          </div>
          <div className="p-2 bg-muted/50 rounded-xl border border-border">
            <span className="text-lg font-bold text-foreground">
              {user._count.reviews}
            </span>
            <span className="block text-[10px] text-muted-foreground">
              Avis Déposés
            </span>
          </div>
        </div>
      </div>

      <div className="md:col-span-2 space-y-6">
        <div className="bg-card border border-border rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#D94E28]" />
              <h2 className="text-sm font-bold text-foreground">
                Dernières Réservations
              </h2>
            </div>
            <Link
              href="/account/reservations"
              className="text-xs font-semibold text-[#D94E28] hover:underline inline-flex items-center gap-1"
            >
              <span>Voir l&apos;historique complet</span>
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          {user.reservations.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#777777] space-y-3">
              <p>Vous n&apos;avez aucune réservation enregistrée pour l&apos;instant.</p>
              <Link
                href="/restaurants"
                className="inline-block px-4 py-2 bg-[#D94E28] text-white font-semibold rounded-xl hover:bg-[#B83D1B] transition-colors"
              >
                Explorer les restaurants
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {user.reservations.map((r) => {
                const formattedDate = format(new Date(r.date), "dd MMMM yyyy", {
                  locale: fr,
                });

                return (
                  <div
                    key={r.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F9FAFB] transition-colors"
                  >
                    <div className="space-y-1">
                      <Link
                        href={`/restaurant/${r.restaurant.slug}`}
                        className="font-bold text-sm text-[#242424] hover:text-[#D94E28] transition-colors"
                      >
                        {r.restaurant.name}
                      </Link>
                      <div className="flex items-center gap-3 text-xs text-[#777777]">
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#D94E28]" />
                          {r.restaurant.commune.nameFr}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formattedDate} à {r.time}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <span className="text-xs font-semibold text-[#777777]">
                        {r.covers} pers.
                      </span>
                      <Link
                        href={`/reservation/${r.referenceNumber}`}
                        className="px-3 py-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#242424] text-xs font-semibold rounded-lg transition-colors"
                      >
                        Détails
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#242424] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#242424] tracking-tight">
            Mon Espace Client
          </h1>
          <p className="text-xs text-[#777777] mt-1">
            Gérez vos informations personnelles et vos réservations de table.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="p-12 text-center text-[#777777] flex items-center justify-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-[#D94E28]" />
              <span className="text-sm">Chargement de votre compte...</span>
            </div>
          }
        >
          <AccountContent />
        </Suspense>
      </div>
    </div>
  );
}
