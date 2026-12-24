"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { MemberRole } from "@prisma/client";

export type TeamActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function addStaffMember(
  restaurantId: string,
  email: string,
  permissions: {
    canViewFinances: boolean;
    canManageMenu: boolean;
    canManagePhotos: boolean;
    canManageTables: boolean;
  }
): Promise<TeamActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Non autorisé." };

    const currentMember = await prisma.restaurantMember.findFirst({
      where: { restaurantId, userId: session.user.id },
    });

    if (!currentMember || currentMember.role !== "OWNER") {
      return { success: false, error: "Seul le propriétaire peut ajouter des employés." };
    }

    const cleanEmail = email.trim().toLowerCase();
    const targetUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (!targetUser) {
      return {
        success: false,
        error: "Aucun compte trouvé avec cet email. L'employé doit d'abord s'inscrire sur GoResto.",
      };
    }

    const existing = await prisma.restaurantMember.findFirst({
      where: { restaurantId, userId: targetUser.id },
    });

    if (existing) {
      return { success: false, error: "Cet utilisateur fait déjà partie de l'équipe." };
    }

    await prisma.restaurantMember.create({
      data: {
        restaurantId,
        userId: targetUser.id,
        role: MemberRole.STAFF,
        canViewFinances: permissions.canViewFinances,
        canManageMenu: permissions.canManageMenu,
        canManagePhotos: permissions.canManagePhotos,
        canManageTables: permissions.canManageTables,
      },
    });

    // Mettre à jour le rôle de base de l'utilisateur s'il était simple client
    if (targetUser.role === "CUSTOMER") {
      await prisma.user.update({
        where: { id: targetUser.id },
        data: { role: "RESTAURATEUR_STAFF" },
      });
    }

    revalidatePath("/pro/team");
    return { success: true, message: "Employé ajouté avec succès." };
  } catch (error) {
    console.error("Erreur addStaffMember:", error);
    return { success: false, error: "Erreur lors de l'ajout de l'employé." };
  }
}

export async function updatePermissions(
  memberId: string,
  restaurantId: string,
  permissions: {
    canViewFinances: boolean;
    canManageMenu: boolean;
    canManagePhotos: boolean;
    canManageTables: boolean;
  }
): Promise<TeamActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Non autorisé." };

    const currentMember = await prisma.restaurantMember.findFirst({
      where: { restaurantId, userId: session.user.id },
    });

    if (!currentMember || currentMember.role !== "OWNER") {
      return { success: false, error: "Action réservée au propriétaire." };
    }

    const targetMember = await prisma.restaurantMember.findUnique({
      where: { id: memberId },
      select: { id: true, restaurantId: true },
    });

    if (!targetMember || targetMember.restaurantId !== restaurantId) {
      return { success: false, error: "Membre introuvable pour cet établissement." };
    }

    await prisma.restaurantMember.update({
      where: { id: memberId },
      data: permissions,
    });

    revalidatePath("/pro/team");
    return { success: true, message: "Permissions mises à jour." };
  } catch (error) {
    console.error("Erreur updatePermissions:", error);
    return { success: false, error: "Erreur lors de la mise à jour." };
  }
}

export async function removeStaffMember(
  memberId: string,
  restaurantId: string
): Promise<TeamActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) return { success: false, error: "Non autorisé." };

    const currentMember = await prisma.restaurantMember.findFirst({
      where: { restaurantId, userId: session.user.id },
    });

    if (!currentMember || currentMember.role !== "OWNER") {
      return { success: false, error: "Action réservée au propriétaire." };
    }

    const targetMember = await prisma.restaurantMember.findUnique({
      where: { id: memberId },
      select: { id: true, restaurantId: true, role: true },
    });

    if (!targetMember || targetMember.restaurantId !== restaurantId) {
      return { success: false, error: "Membre introuvable pour cet établissement." };
    }

    if (targetMember.role === "OWNER") {
      return { success: false, error: "Impossible de supprimer le propriétaire." };
    }

    await prisma.restaurantMember.delete({
      where: { id: memberId },
    });

    revalidatePath("/pro/team");
    return { success: true, message: "Employé retiré de l'équipe." };
  } catch (error) {
    console.error("Erreur removeStaffMember:", error);
    return { success: false, error: "Erreur lors de la suppression." };
  }
}
