"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  AiServiceError,
} from "@/lib/ai/client";
import {
  ExtractedMenuDTO,
  ExtractedMenuSchema,
  scanMenuImagesWithVision,
} from "@/lib/ai/menu-scanner";
import { inferPrepStation } from "./menu-transcription";
import { sanitizeText } from "@/lib/security-guards";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 Mo

const ImportMenuInputSchema = z.object({
  restaurantId: z.string().uuid(),
  categories: ExtractedMenuSchema.shape.categories,
  estimateCostPercent: z.number().int().min(0).max(80).optional(),
});

export async function scanMenuPhotosAction(formData: FormData): Promise<{
  success: boolean;
  data?: ExtractedMenuDTO;
  error?: string;
}> {
  try {
    const restaurantId = String(formData.get("restaurantId") ?? "");
    if (!restaurantId) {
      return { success: false, error: "Identifiant restaurant manquant." };
    }

    await requireTenantAccess(restaurantId, "manage_menu");

    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length === 0) {
      return { success: false, error: "Veuillez sélectionner au moins une photo de votre carte." };
    }
    if (files.length > 5) {
      return { success: false, error: "Maximum 5 photos par analyse." };
    }

    const encodedImages: {
      mimeType: "image/jpeg" | "image/png" | "image/webp";
      base64: string;
    }[] = [];

    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return {
          success: false,
          error: `Format non supporté (${file.name}). Utilisez JPG, PNG ou WebP.`,
        };
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return {
          success: false,
          error: `Le fichier ${file.name} dépasse 10 Mo.`,
        };
      }

      const buf = Buffer.from(await file.arrayBuffer());
      encodedImages.push({
        mimeType: file.type as "image/jpeg" | "image/png" | "image/webp",
        base64: buf.toString("base64"),
      });
    }

    const extracted = await scanMenuImagesWithVision(encodedImages);
    return { success: true, data: extracted };
  } catch (error) {
    if (error instanceof AiServiceError) {
      return { success: false, error: error.message };
    }
    console.error("Erreur scanMenuPhotosAction:", error);
    return {
      success: false,
      error: "Impossible d'analyser la carte pour le moment.",
    };
  }
}

export async function importScannedMenuAction(
  rawInput: z.input<typeof ImportMenuInputSchema>
): Promise<{
  success: boolean;
  categoriesCount?: number;
  itemsCount?: number;
  error?: string;
}> {
  try {
    const parsed = ImportMenuInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données du menu invalides.",
      };
    }

    const { restaurantId, categories, estimateCostPercent } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_menu");

    const result = await prisma.$transaction(async (tx) => {
      let autoCostIngredientId: string | null = null;
      if (estimateCostPercent && estimateCostPercent > 0) {
        const existingIng = await tx.ingredient.findFirst({
          where: { restaurantId, name: "Coût matière estimé (Auto)" },
          select: { id: true },
        });
        if (existingIng) {
          autoCostIngredientId = existingIng.id;
        } else {
          const createdIng = await tx.ingredient.create({
            data: {
              restaurantId,
              name: "Coût matière estimé (Auto)",
              unit: "DZD",
              costPerUnitDZD: 1,
              currentStock: 99999,
            },
            select: { id: true },
          });
          autoCostIngredientId = createdIng.id;
        }
      }
      const existingCats = await tx.menuCategory.findMany({
        where: { restaurantId },
        orderBy: { sortOrder: "asc" },
      });

      const catByName = new Map(
        existingCats.map((c) => [c.nameFr.trim().toLowerCase(), c])
      );
      let nextSortOrder = existingCats.length;
      let createdCategories = 0;
      let createdItems = 0;

      for (const cat of categories) {
        const cleanCatName = sanitizeText(cat.name, 80);
        if (!cleanCatName || cat.items.length === 0) continue;

        let targetCat = catByName.get(cleanCatName.toLowerCase());
        if (!targetCat) {
          targetCat = await tx.menuCategory.create({
            data: {
              restaurantId,
              nameFr: cleanCatName,
              sortOrder: nextSortOrder++,
            },
          });
          catByName.set(cleanCatName.toLowerCase(), targetCat);
          createdCategories++;
        }

        const itemsToInsert = cat.items
          .map((item) => {
            const nameFr = sanitizeText(item.name, 120);
            if (!nameFr) return null;
            return {
              categoryId: targetCat!.id,
              nameFr,
              description: item.description
                ? sanitizeText(item.description, 300) || null
                : null,
              priceDZD: Math.max(0, Math.round(item.priceDzd)),
              allergens: item.allergens
                .map((a) => sanitizeText(a, 40))
                .filter(Boolean),
              station: inferPrepStation(cleanCatName, nameFr),
              isAvailable: true,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        if (itemsToInsert.length > 0) {
          for (const itemData of itemsToInsert) {
            const createdItem = await tx.menuItem.create({
              data: itemData,
              select: { id: true, priceDZD: true },
            });
            if (autoCostIngredientId && estimateCostPercent && createdItem.priceDZD > 0) {
              const estCost = Math.round(
                (createdItem.priceDZD * estimateCostPercent) / 100
              );
              if (estCost > 0) {
                await tx.menuItemIngredient.create({
                  data: {
                    menuItemId: createdItem.id,
                    ingredientId: autoCostIngredientId,
                    quantityRequired: estCost,
                  },
                });
              }
            }
          }
          createdItems += itemsToInsert.length;
        }
      }

      return { createdCategories, createdItems };
    });

    revalidatePath("/pro/menu");
    revalidatePath("/pro/pos");
    revalidatePath("/restaurants");

    return {
      success: true,
      categoriesCount: result.createdCategories,
      itemsCount: result.createdItems,
    };
  } catch (error) {
    console.error("Erreur importScannedMenuAction:", error);
    return {
      success: false,
      error: "Erreur lors de l'importation en base de données.",
    };
  }
}
