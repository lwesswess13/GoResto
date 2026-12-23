import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Armchair, Plus, Trash2 } from "lucide-react";
import { TableManagerClient } from "@/components/pro/TableManagerClient";

export default async function ProTablesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pro/tables");

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          tables: { orderBy: { name: "asc" } },
          diningAreas: true,
        },
      },
    },
  });

  if (!membership) redirect("/pro");

  const canManage = membership.role === "OWNER" || membership.role === "MANAGER" || membership.canManageTables;

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border)] pb-4 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <Armchair className="h-6 w-6 text-[#D94E28]" />
            Plan & Configuration des Tables
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Ajoutez, ajustez le nombre de places et supprimez vos tables de restaurant.
          </p>
        </div>
      </div>

      <TableManagerClient
        restaurantId={membership.restaurantId}
        canManage={canManage}
        initialTables={membership.restaurant.tables}
        areas={membership.restaurant.diningAreas}
      />
    </div>
  );
}
