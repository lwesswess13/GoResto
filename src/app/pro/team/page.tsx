import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Users, Lock } from "lucide-react";
import { TeamManagerClient } from "@/components/pro/TeamManagerClient";

export default async function ProTeamPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pro/team");

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership || membership.role !== "OWNER") {
    return (
      <div className="p-8 text-center max-w-md mx-auto bg-[var(--card)] rounded-2xl border border-[var(--border)] mt-12 text-[var(--foreground)]">
        <Lock className="h-10 w-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Accès Réservé au Propriétaire</h2>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Seul le propriétaire de l&apos;établissement peut ajouter des employés et attribuer leurs permissions.
        </p>
      </div>
    );
  }

  const teamMembers = await prisma.restaurantMember.findMany({
    where: { restaurantId: membership.restaurantId },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-4 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-[#D94E28]" />
            Équipe & Droits d&apos;Accès
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Gérez les comptes employés de votre restaurant et activez/désactivez leurs accès aux finances, au menu et aux photos.
          </p>
        </div>
      </div>

      <TeamManagerClient
        restaurantId={membership.restaurantId}
        currentUserId={session.user.id}
        members={teamMembers.map((m) => ({
          id: m.id,
          userId: m.userId,
          name: m.user.name || "Employé",
          email: m.user.email || "",
          role: m.role,
          canViewFinances: m.canViewFinances,
          canManageMenu: m.canManageMenu,
          canManagePhotos: m.canManagePhotos,
          canManageTables: m.canManageTables,
        }))}
      />
    </div>
  );
}
