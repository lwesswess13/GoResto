import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { AdminUsersClient, AdminUserDTO } from "@/components/admin/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin/users");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const users = await prisma.user.findMany({
    take: 200,
    include: {
      memberships: {
        include: {
          restaurant: { select: { name: true } },
        },
      },
      _count: {
        select: { reservations: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const dtos: AdminUserDTO[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    restaurantNames: u.memberships.map((m) => m.restaurant.name),
    reservationsCount: u._count.reservations,
    createdAtIso: u.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
          <Users className="h-7 w-7 text-blue-400" />
          <span>Gestion des Utilisateurs & Rôles</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Contrôle total des comptes clients, gérants, staff et administrateurs de la plateforme.
        </p>
      </div>

      <AdminUsersClient users={dtos} currentAdminId={session.user.id} />
    </div>
  );
}
