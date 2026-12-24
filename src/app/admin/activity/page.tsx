import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Activity, Banknote, CalendarDays } from "lucide-react";
import { AdminReservationLookup } from "@/components/admin/AdminReservationLookup";

export const dynamic = "force-dynamic";

export default async function AdminActivityPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin/activity");
  }
  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const [recentOrders, recentReservations] = await Promise.all([
    prisma.tableOrder.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      include: {
        restaurant: { select: { name: true } },
        diningTable: { select: { name: true } },
      },
    }),
    prisma.reservation.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      include: {
        restaurant: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground flex items-center gap-2.5">
          <Activity className="h-7 w-7 text-emerald-400" />
          <span>Flux Live Plateforme (POS & Réservations)</span>
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Supervision en temps réel des dernières commandes encaissées et réservations sur tout le réseau GoResto.
        </p>
      </div>

      <AdminReservationLookup />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Flux Commandes POS */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
              <Banknote className="h-4 w-4 text-emerald-400" />
              Dernières Commandes POS ({recentOrders.length})
            </h2>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucune commande POS enregistrée.
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[560px] overflow-y-auto">
              {recentOrders.map((ord) => (
                <div key={ord.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground truncate">
                      {ord.restaurant.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {ord.diningTable?.name ?? ord.orderType} •{" "}
                      {format(new Date(ord.createdAt), "dd/MM HH:mm", { locale: fr })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-black text-emerald-400">
                      {ord.totalAmountDZD.toLocaleString("fr-DZ")} DA
                    </p>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">
                      {ord.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Flux Réservations */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-blue-400" />
              Dernières Réservations ({recentReservations.length})
            </h2>
          </div>
          {recentReservations.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucune réservation enregistrée.
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[560px] overflow-y-auto">
              {recentReservations.map((res) => (
                <div key={res.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground truncate">
                      {res.guestName} ({res.covers} pers.) → {res.restaurant.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">
                      {format(new Date(res.date), "dd/MM/yyyy", { locale: fr })} à {res.time} •{" "}
                      {res.referenceNumber}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      res.status === "COMPLETED" || res.status === "CONFIRMED"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : res.status === "NO_SHOW" || res.status.startsWith("CANCELLED")
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {res.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
