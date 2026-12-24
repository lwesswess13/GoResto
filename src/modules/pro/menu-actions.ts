"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { PrepStation } from "@prisma/client";
import {
  TranscribedMenuPayload,
  TranscribedMenuPayloadSchema,
} from "./menu-transcription";

export type MenuActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

async function verifyRestaurantMenuAccess(restaurantId: string, userId: string, userRole?: string) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: {
      members: { where: { userId } },
    },
  });
  if (!restaurant) {
    return { ok: false as const, error: "Établissement introuvable." };
  }
  if (userRole !== "SUPER_ADMIN" && restaurant.members.length === 0) {
    return { ok: false as const, error: "Accès refusé pour ce restaurant." };
  }
  return { ok: true as const, restaurant };
}

// 1. Basculer la disponibilité d'un plat (En stock / Rupture)
export async function toggleItemAvailability(
  itemId: string
): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const item = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: {
        category: {
          include: {
            restaurant: {
              include: {
                members: { where: { userId: session.user.id } },
              },
            },
          },
        },
      },
    });

    if (!item) {
      return { success: false, error: "Article introuvable." };
    }

    const userRole = session.user.role;
    if (
      userRole !== "SUPER_ADMIN" &&
      item.category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé pour ce restaurant." };
    }

    const updated = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isAvailable: !item.isAvailable },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${item.category.restaurant.slug}`);

    return {
      success: true,
      message: `Plat marqué comme ${updated.isAvailable ? "disponible" : "épuisé"}.`,
    };
  } catch (error) {
    console.error("Erreur toggleItemAvailability:", error);
    return { success: false, error: "Erreur lors du changement de disponibilité." };
  }
}

// 2. Ajouter un plat à une catégorie
export async function createMenuItem(formData: FormData): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const categoryId = formData.get("categoryId") as string;
    const nameFr = (formData.get("nameFr") as string)?.trim();
    const nameAr = ((formData.get("nameAr") as string) || "").trim() || null;
    const description = ((formData.get("description") as string) || "").trim() || null;
    const priceDZD = parseInt(formData.get("priceDZD") as string, 10);
    const rawStation = formData.get("station") as string | null;
    const station: PrepStation =
      rawStation === "COLD_KITCHEN" ||
      rawStation === "BAR" ||
      rawStation === "PASTRY" ||
      rawStation === "GRILL"
        ? rawStation
        : "HOT_KITCHEN";

    if (!categoryId || !nameFr || isNaN(priceDZD) || priceDZD <= 0) {
      return { success: false, error: "Veuillez renseigner un nom et un prix valide en DZD." };
    }

    const category = await prisma.menuCategory.findUnique({
      where: { id: categoryId },
      include: {
        restaurant: {
          include: {
            members: { where: { userId: session.user.id } },
          },
        },
      },
    });

    if (!category) {
      return { success: false, error: "Catégorie introuvable." };
    }

    const userRole = session.user.role;
    if (
      userRole !== "SUPER_ADMIN" &&
      category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé." };
    }

    await prisma.menuItem.create({
      data: {
        categoryId,
        nameFr,
        nameAr,
        description,
        priceDZD,
        station,
        isAvailable: true,
      },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${category.restaurant.slug}`);

    return { success: true, message: "Plat ajouté au menu avec succès." };
  } catch (error) {
    console.error("Erreur createMenuItem:", error);
    return { success: false, error: "Erreur lors de l'ajout du plat." };
  }
}

// 3. Supprimer un plat
export async function deleteMenuItem(itemId: string): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const item = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: {
        category: {
          include: {
            restaurant: {
              include: {
                members: { where: { userId: session.user.id } },
              },
            },
          },
        },
      },
    });

    if (!item) {
      return { success: false, error: "Article introuvable." };
    }

    const userRole = session.user.role;
    if (
      userRole !== "SUPER_ADMIN" &&
      item.category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé." };
    }

    await prisma.menuItem.delete({
      where: { id: itemId },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${item.category.restaurant.slug}`);

    return { success: true, message: "Plat supprimé." };
  } catch (error) {
    console.error("Erreur deleteMenuItem:", error);
    return { success: false, error: "Erreur lors de la suppression." };
  }
}

// 4. Modifier un plat existant
export async function updateMenuItem(input: {
  itemId: string;
  categoryId: string;
  nameFr: string;
  nameAr?: string | null;
  description?: string | null;
  priceDZD: number;
  station: PrepStation;
  isAvailable: boolean;
}): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const nameFr = input.nameFr.trim();
    if (!nameFr || !Number.isFinite(input.priceDZD) || input.priceDZD <= 0) {
      return { success: false, error: "Nom et prix en DA valides requis." };
    }

    const item = await prisma.menuItem.findUnique({
      where: { id: input.itemId },
      include: {
        category: {
          include: {
            restaurant: {
              include: { members: { where: { userId: session.user.id } } },
            },
          },
        },
      },
    });

    if (!item) {
      return { success: false, error: "Plat introuvable." };
    }

    if (
      session.user.role !== "SUPER_ADMIN" &&
      item.category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé." };
    }

    // Vérifier que la catégorie cible appartient au même restaurant
    const targetCategory = await prisma.menuCategory.findUnique({
      where: { id: input.categoryId },
    });
    if (!targetCategory || targetCategory.restaurantId !== item.category.restaurantId) {
      return { success: false, error: "Catégorie cible invalide." };
    }

    await prisma.menuItem.update({
      where: { id: input.itemId },
      data: {
        categoryId: input.categoryId,
        nameFr,
        nameAr: input.nameAr?.trim() || null,
        description: input.description?.trim() || null,
        priceDZD: Math.round(input.priceDZD),
        station: input.station,
        isAvailable: input.isAvailable,
      },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${item.category.restaurant.slug}`);

    return { success: true, message: "Plat mis à jour." };
  } catch (error) {
    console.error("Erreur updateMenuItem:", error);
    return { success: false, error: "Erreur lors de la modification du plat." };
  }
}

// 5. Créer une catégorie de menu
export async function createMenuCategory(input: {
  restaurantId: string;
  nameFr: string;
  nameAr?: string | null;
}): Promise<MenuActionResult & { categoryId?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const nameFr = input.nameFr.trim();
    if (!nameFr) {
      return { success: false, error: "Le nom de la catégorie est requis." };
    }

    const access = await verifyRestaurantMenuAccess(
      input.restaurantId,
      session.user.id,
      session.user.role
    );
    if (!access.ok) {
      return { success: false, error: access.error };
    }

    const lastCat = await prisma.menuCategory.findFirst({
      where: { restaurantId: input.restaurantId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const created = await prisma.menuCategory.create({
      data: {
        restaurantId: input.restaurantId,
        nameFr,
        nameAr: input.nameAr?.trim() || null,
        sortOrder: (lastCat?.sortOrder ?? -1) + 1,
      },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${access.restaurant.slug}`);

    return {
      success: true,
      categoryId: created.id,
      message: `Catégorie "${created.nameFr}" ajoutée.`,
    };
  } catch (error) {
    console.error("Erreur createMenuCategory:", error);
    return { success: false, error: "Impossible de créer la catégorie." };
  }
}

// 6. Renommer / réordonner une catégorie
export async function updateMenuCategory(input: {
  categoryId: string;
  nameFr: string;
  nameAr?: string | null;
  sortOrder?: number;
}): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const nameFr = input.nameFr.trim();
    if (!nameFr) {
      return { success: false, error: "Le nom de la catégorie est requis." };
    }

    const category = await prisma.menuCategory.findUnique({
      where: { id: input.categoryId },
      include: {
        restaurant: {
          include: { members: { where: { userId: session.user.id } } },
        },
      },
    });

    if (!category) {
      return { success: false, error: "Catégorie introuvable." };
    }

    if (
      session.user.role !== "SUPER_ADMIN" &&
      category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé." };
    }

    await prisma.menuCategory.update({
      where: { id: input.categoryId },
      data: {
        nameFr,
        nameAr: input.nameAr?.trim() || null,
        ...(typeof input.sortOrder === "number" ? { sortOrder: input.sortOrder } : {}),
      },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${category.restaurant.slug}`);

    return { success: true, message: "Catégorie mise à jour." };
  } catch (error) {
    console.error("Erreur updateMenuCategory:", error);
    return { success: false, error: "Impossible de modifier la catégorie." };
  }
}

// 7. Supprimer une catégorie (et ses plats)
export async function deleteMenuCategory(categoryId: string): Promise<MenuActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const category = await prisma.menuCategory.findUnique({
      where: { id: categoryId },
      include: {
        restaurant: {
          include: { members: { where: { userId: session.user.id } } },
        },
      },
    });

    if (!category) {
      return { success: false, error: "Catégorie introuvable." };
    }

    if (
      session.user.role !== "SUPER_ADMIN" &&
      category.restaurant.members.length === 0
    ) {
      return { success: false, error: "Accès refusé." };
    }

    await prisma.menuCategory.delete({
      where: { id: categoryId },
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${category.restaurant.slug}`);

    return { success: true, message: `Catégorie "${category.nameFr}" supprimée.` };
  } catch (error) {
    console.error("Erreur deleteMenuCategory:", error);
    return { success: false, error: "Impossible de supprimer la catégorie." };
  }
}

// 8. Importer en masse un menu transcrit depuis une photo (transaction atomique)
export async function importTranscribedMenuAction(input: {
  restaurantId: string;
  categories: TranscribedMenuPayload["categories"];
}): Promise<MenuActionResult & { importedItemsCount?: number }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const parsed = TranscribedMenuPayloadSchema.safeParse({
      categories: input.categories,
    });
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Structure du menu invalide.",
      };
    }

    const access = await verifyRestaurantMenuAccess(
      input.restaurantId,
      session.user.id,
      session.user.role
    );
    if (!access.ok) {
      return { success: false, error: access.error };
    }

    const importedItemsCount = await prisma.$transaction(async (tx) => {
      const existingCats = await tx.menuCategory.findMany({
        where: { restaurantId: input.restaurantId },
        orderBy: { sortOrder: "asc" },
      });

      const catByNormalizedName = new Map(
        existingCats.map((c) => [c.nameFr.trim().toLowerCase(), c])
      );
      let nextSortOrder =
        existingCats.length > 0
          ? Math.max(...existingCats.map((c) => c.sortOrder)) + 1
          : 0;

      let totalCreated = 0;

      for (const cat of parsed.data.categories) {
        const key = cat.nameFr.trim().toLowerCase();
        let targetCat = catByNormalizedName.get(key);

        if (!targetCat) {
          targetCat = await tx.menuCategory.create({
            data: {
              restaurantId: input.restaurantId,
              nameFr: cat.nameFr.trim(),
              nameAr: cat.nameAr?.trim() || null,
              sortOrder: nextSortOrder++,
            },
          });
          catByNormalizedName.set(key, targetCat);
        }

        await tx.menuItem.createMany({
          data: cat.items.map((item) => ({
            categoryId: targetCat.id,
            nameFr: item.nameFr.trim(),
            nameAr: item.nameAr?.trim() || null,
            description: item.description?.trim() || null,
            priceDZD: Math.round(item.priceDZD),
            station: item.station,
            isAvailable: true,
          })),
        });

        totalCreated += cat.items.length;
      }

      return totalCreated;
    });

    revalidatePath("/pro/menu");
    revalidatePath(`/restaurant/${access.restaurant.slug}`);

    return {
      success: true,
      importedItemsCount,
      message: `${importedItemsCount} plat(s) importé(s) sur votre carte GoResto.`,
    };
  } catch (error) {
    console.error("Erreur importTranscribedMenuAction:", error);
    return {
      success: false,
      error: "Erreur lors de l'importation du menu transcrit.",
    };
  }
}
