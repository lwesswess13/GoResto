"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { MemberRole } from "@prisma/client";

// ----------------------------------------------------
// 1. GESTION DES TABLES (Ajout / Modification / Suppression)
// ----------------------------------------------------

export async function createTableAction(
  restaurantId: string,
  name: string,
  minCovers: number,
  maxCovers: number,
  areaId?: string
) {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");

    if (!name.trim()) {
      return { success: false, error: "Le nom de la table est requis." };
    }

    await prisma.diningTable.create({
      data: {
        restaurantId,
        name: name.trim(),
        minCovers,
        maxCovers,
        areaId: areaId || null,
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/tables");
    return { success: true, message: "Table ajoutée avec succès." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Permission 'Gestion des tables' requise.",
    };
  }
}

export async function deleteTableAction(tableId: string, restaurantId: string) {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");

    const table = await prisma.diningTable.findUnique({
      where: { id: tableId },
      select: { id: true, restaurantId: true },
    });
    if (!table || table.restaurantId !== restaurantId) {
      return { success: false, error: "Table introuvable pour cet établissement." };
    }

    await prisma.diningTable.delete({
      where: { id: tableId },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/tables");
    return { success: true, message: "Table supprimée." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Permission 'Gestion des tables' requise.",
    };
  }
}

// ----------------------------------------------------
// 2. GESTION DES PLATS & STOCKS (Ajout / Suppression / Toggle)
// ----------------------------------------------------

export async function toggleMenuItemStock(itemId: string, restaurantId: string) {
  try {
    await requireTenantAccess(restaurantId, "manage_menu");

    const item = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: { category: { select: { restaurantId: true } } },
    });
    if (!item || item.category.restaurantId !== restaurantId) {
      return { success: false, error: "Plat introuvable pour cet établissement." };
    }

    const updated = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isAvailable: !item.isAvailable },
    });

    revalidatePath("/pro/menu");
    return { success: true, isAvailable: updated.isAvailable };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Permission 'Gestion de la carte' requise.",
    };
  }
}

export async function addMenuItemWithPhoto(
  restaurantId: string,
  categoryId: string,
  nameFr: string,
  priceDZD: number,
  description: string,
  imageUrl?: string
) {
  try {
    await requireTenantAccess(restaurantId, "manage_menu");

    const category = await prisma.menuCategory.findUnique({
      where: { id: categoryId },
      select: { id: true, restaurantId: true },
    });
    if (!category || category.restaurantId !== restaurantId) {
      return { success: false, error: "Catégorie introuvable pour cet établissement." };
    }

    const trimmedImageUrl = imageUrl?.trim();
    const safeImageUrl =
      trimmedImageUrl &&
      (trimmedImageUrl.startsWith("/uploads/") ||
        trimmedImageUrl.startsWith("https://") ||
        trimmedImageUrl.startsWith("http://"))
        ? trimmedImageUrl
        : null;

    await prisma.menuItem.create({
      data: {
        categoryId,
        nameFr: nameFr.trim(),
        priceDZD: Math.max(0, Math.round(priceDZD)),
        description: description || null,
        imageUrl: safeImageUrl,
        isAvailable: true,
      },
    });

    revalidatePath("/pro/menu");
    return { success: true, message: "Plat créé avec succès." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Permission 'Gestion de la carte' requise.",
    };
  }
}

export async function removeMenuItem(itemId: string, restaurantId: string) {
  try {
    await requireTenantAccess(restaurantId, "manage_menu");

    const item = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: { category: { select: { restaurantId: true } } },
    });
    if (!item || item.category.restaurantId !== restaurantId) {
      return { success: false, error: "Plat introuvable pour cet établissement." };
    }

    await prisma.menuItem.delete({ where: { id: itemId } });
    revalidatePath("/pro/menu");
    return { success: true, message: "Plat supprimé." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Permission 'Gestion de la carte' requise.",
    };
  }
}

// ----------------------------------------------------
// 3. GESTION DES EMPLOYÉS & DROITS D'ACCÈS
// ----------------------------------------------------

export async function addEmployeeByEmail(
  restaurantId: string,
  email: string,
  permissions: {
    canViewFinances: boolean;
    canManageMenu: boolean;
    canManagePhotos: boolean;
    canManageTables: boolean;
  }
) {
  try {
    const ctx = await requireTenantAccess(restaurantId, "manage_staff");
    if (ctx.memberRole !== "OWNER" && ctx.memberRole !== "SUPER_ADMIN") {
      return { success: false, error: "Seul le propriétaire peut gérer les employés." };
    }

    const targetUser = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!targetUser) {
      return {
        success: false,
        error: "Aucun utilisateur trouvé avec cet email. L'employé doit d'abord créer son compte sur GoResto.",
      };
    }

    const existing = await prisma.restaurantMember.findFirst({
      where: { restaurantId, userId: targetUser.id },
    });

    if (existing) {
      return { success: false, error: "Cet utilisateur fait déjà partie de l'équipe." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.restaurantMember.create({
        data: {
          restaurantId,
          userId: targetUser.id,
          role: MemberRole.STAFF,
          ...permissions,
        },
      });

      if (targetUser.role === "CUSTOMER") {
        await tx.user.update({
          where: { id: targetUser.id },
          data: { role: "RESTAURATEUR_STAFF" },
        });
      }
    });

    revalidatePath("/pro/team");
    return { success: true, message: "Employé rattaché avec succès." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'ajout de l'employé.",
    };
  }
}

export async function updateStaffPermissions(
  memberId: string,
  restaurantId: string,
  permissions: {
    canViewFinances: boolean;
    canManageMenu: boolean;
    canManagePhotos: boolean;
    canManageTables: boolean;
  }
) {
  try {
    const ctx = await requireTenantAccess(restaurantId, "manage_staff");
    if (ctx.memberRole !== "OWNER" && ctx.memberRole !== "SUPER_ADMIN") {
      return { success: false, error: "Seul le propriétaire peut modifier les permissions." };
    }

    const targetMember = await prisma.restaurantMember.findUnique({
      where: { id: memberId },
      select: { id: true, restaurantId: true, role: true },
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
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour.",
    };
  }
}

export async function removeEmployee(memberId: string, restaurantId: string) {
  try {
    const ctx = await requireTenantAccess(restaurantId, "manage_staff");
    if (ctx.memberRole !== "OWNER" && ctx.memberRole !== "SUPER_ADMIN") {
      return { success: false, error: "Action réservée au gérant." };
    }

    const targetMember = await prisma.restaurantMember.findUnique({
      where: { id: memberId },
      select: { id: true, restaurantId: true, role: true },
    });
    if (!targetMember || targetMember.restaurantId !== restaurantId) {
      return { success: false, error: "Membre introuvable pour cet établissement." };
    }
    if (targetMember.role === "OWNER") {
      return { success: false, error: "Impossible de révoquer le propriétaire." };
    }

    await prisma.restaurantMember.delete({ where: { id: memberId } });
    revalidatePath("/pro/team");
    return { success: true, message: "Accès employé révoqué." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suppression.",
    };
  }
}
