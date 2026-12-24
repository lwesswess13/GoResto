"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";

export type CockpitActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  );
}

// 1. AJOUT DE PHOTO DE L'ÉTABLISSEMENT
export async function addRestaurantPhoto(
  restaurantId: string,
  url: string,
  altText: string,
  isCover: boolean = false
): Promise<CockpitActionResult> {
  try {
    await requireTenantAccess(restaurantId, "manage_photos");

    if (!isValidImageUrl(url)) {
      return { success: false, error: "L'URL de l'image est invalide." };
    }

    if (isCover) {
      await prisma.restaurantPhoto.updateMany({
        where: { restaurantId },
        data: { isCover: false },
      });
    }

    await prisma.restaurantPhoto.create({
      data: {
        restaurantId,
        url: url.trim(),
        altText: altText || "Photo du restaurant",
        isCover,
      },
    });

    revalidatePath("/pro/photos");
    revalidatePath(`/restaurant/[slug]`, "page");
    return { success: true, message: "Photo ajoutée avec succès." };
  } catch (error) {
    console.error("Erreur addRestaurantPhoto:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'ajout de la photo.",
    };
  }
}

// 2. SUPPRESSION DE PHOTO AVEC RÈGLE STRICTE DES 5 PHOTOS MINIMUM
export async function deleteRestaurantPhoto(
  photoId: string,
  restaurantId: string
): Promise<CockpitActionResult> {
  try {
    await requireTenantAccess(restaurantId, "manage_photos");

    const photo = await prisma.restaurantPhoto.findUnique({
      where: { id: photoId },
      select: { id: true, restaurantId: true },
    });

    if (!photo || photo.restaurantId !== restaurantId) {
      return { success: false, error: "Photo introuvable pour cet établissement." };
    }

    const totalPhotos = await prisma.restaurantPhoto.count({
      where: { restaurantId },
    });

    if (totalPhotos <= 5) {
      return {
        success: false,
        error: "Action bloquée : votre établissement doit conserver au minimum 5 photos pour garantir une visibilité optimale aux clients.",
      };
    }

    await prisma.restaurantPhoto.delete({
      where: { id: photoId },
    });

    revalidatePath("/pro/photos");
    revalidatePath(`/restaurant/[slug]`, "page");
    return { success: true, message: "Photo supprimée avec succès." };
  } catch (error) {
    console.error("Erreur deleteRestaurantPhoto:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suppression de la photo.",
    };
  }
}

// 3. ASSIGNATION D'UNE RÉSERVATION À UNE TABLE PHYSIQUE
export async function assignReservationToTable(
  reservationId: string,
  tableId: string | null
): Promise<CockpitActionResult> {
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { id: true, restaurantId: true },
    });

    if (!reservation) {
      return { success: false, error: "Réservation introuvable." };
    }

    await requireTenantAccess(reservation.restaurantId, "manage_tables");

    if (tableId) {
      const table = await prisma.diningTable.findUnique({
        where: { id: tableId },
        select: { id: true, restaurantId: true },
      });
      if (!table || table.restaurantId !== reservation.restaurantId) {
        return { success: false, error: "Table invalide pour cet établissement." };
      }
    }

    await prisma.reservation.update({
      where: { id: reservationId },
      data: { tableId: tableId || null },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    revalidatePath("/pro/tables");
    return { success: true, message: "Table assignée avec succès." };
  } catch (error) {
    console.error("Erreur assignReservationToTable:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Impossible d'assigner la table.",
    };
  }
}

// 4. CRÉATION D'UNE NOUVELLE TABLE PHYSIQUE DANS LA SALLE
export async function createDiningTable(
  restaurantId: string,
  name: string,
  minCovers: number,
  maxCovers: number,
  areaId?: string
): Promise<CockpitActionResult> {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");

    if (!name.trim()) return { success: false, error: "Le nom de la table est requis." };
    if (minCovers < 1 || maxCovers < minCovers || maxCovers > 50) {
      return { success: false, error: "Capacité de table invalide." };
    }

    if (areaId) {
      const area = await prisma.diningArea.findUnique({
        where: { id: areaId },
        select: { restaurantId: true },
      });
      if (!area || area.restaurantId !== restaurantId) {
        return { success: false, error: "Zone de salle invalide." };
      }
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

    revalidatePath("/pro/tables");
    revalidatePath("/pro");
    return { success: true, message: `Table "${name}" ajoutée au plan de salle.` };
  } catch (error) {
    console.error("Erreur createDiningTable:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la création de la table.",
    };
  }
}

// 5. MISE À JOUR DE LA PHOTO D'UN PLAT DU MENU
export async function updateMenuItemImage(
  itemId: string,
  imageUrl: string
): Promise<CockpitActionResult> {
  try {
    const item = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: { category: { select: { restaurantId: true } } },
    });

    if (!item) {
      return { success: false, error: "Plat introuvable." };
    }

    await requireTenantAccess(item.category.restaurantId, "manage_menu");

    const trimmed = imageUrl.trim();
    if (trimmed && !isValidImageUrl(trimmed)) {
      return { success: false, error: "L'URL de l'image est invalide." };
    }

    await prisma.menuItem.update({
      where: { id: itemId },
      data: { imageUrl: trimmed || null },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/[slug]`, "page");
    return { success: true, message: "Photo du plat mise à jour." };
  } catch (error) {
    console.error("Erreur updateMenuItemImage:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour de l'image du plat.",
    };
  }
}
