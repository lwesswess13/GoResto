"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const UpsertIngredientSchema = z.object({
  restaurantId: z.string().uuid(),
  name: z.string().min(2).max(120),
  unit: z.string().min(1).max(20),
  currentStock: z.number().min(0),
  minThreshold: z.number().min(0),
  costPerUnitDZD: z.number().int().min(0).default(0),
});

const AdjustStockSchema = z.object({
  restaurantId: z.string().uuid(),
  ingredientId: z.string().uuid(),
  delta: z.number(),
  reason: z.string().min(2).max(200),
});

const RecordStockWasteSchema = z.object({
  restaurantId: z.string().uuid(),
  ingredientId: z.string().uuid(),
  quantity: z.number().positive(),
  reason: z.string().min(2).max(200),
});

export async function createIngredient(
  rawInput: z.infer<typeof UpsertIngredientSchema>
) {
  try {
    const parsed = UpsertIngredientSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données ingrédient invalides.",
      };
    }

    await requireTenantAccess(parsed.data.restaurantId, "manage_inventory");

    const created = await prisma.ingredient.create({
      data: parsed.data,
    });

    revalidatePath("/pro/menu");
    return { success: true, data: created };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur création ingrédient.",
    };
  }
}

export async function adjustIngredientStock(
  rawInput: z.infer<typeof AdjustStockSchema>
) {
  try {
    const parsed = AdjustStockSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Ajustement invalide.",
      };
    }

    const { restaurantId, ingredientId, delta, reason } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_inventory");

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.ingredient.findFirst({
        where: { id: ingredientId, restaurantId },
        select: { id: true },
      });
      if (!existing) {
        throw new Error("Ingrédient introuvable pour cet établissement.");
      }

      const ing = await tx.ingredient.update({
        where: { id: ingredientId },
        data: {
          currentStock: { increment: delta },
        },
      });

      await tx.stockMovement.create({
        data: {
          restaurantId,
          ingredientId,
          delta,
          reason,
        },
      });

      return ing;
    });

    revalidatePath("/pro/menu");
    return { success: true, data: updated };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur ajustement de stock.",
    };
  }
}

export async function recordStockWasteAction(
  rawInput: z.infer<typeof RecordStockWasteSchema>
) {
  try {
    const parsed = RecordStockWasteSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Déclaration de perte invalide.",
      };
    }

    const { restaurantId, ingredientId, quantity, reason } = parsed.data;
    const ctx = await requireTenantAccess(restaurantId, "manage_inventory");

    const wasteRecord = await prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.findUnique({
        where: { id: ingredientId },
      });
      if (!ingredient || ingredient.restaurantId !== restaurantId) {
        throw new Error("Ingrédient introuvable.");
      }

      const costDZD = Math.round(ingredient.costPerUnitDZD * quantity);

      const updated = await tx.ingredient.update({
        where: { id: ingredientId },
        data: {
          currentStock: { decrement: quantity },
        },
      });

      const waste = await tx.stockWaste.create({
        data: {
          restaurantId,
          ingredientId,
          quantity,
          reason,
          costDZD,
          recordedByUserId: ctx.userId,
        },
      });

      await tx.stockMovement.create({
        data: {
          restaurantId,
          ingredientId,
          delta: -quantity,
          reason: `Perte déclarée : ${reason}`,
        },
      });

      if (updated.currentStock <= 0) {
        const linked = await tx.menuItemIngredient.findMany({
          where: { ingredientId },
          select: { menuItemId: true },
        });
        const menuIds = linked.map((l) => l.menuItemId);
        if (menuIds.length > 0) {
          await tx.menuItem.updateMany({
            where: { id: { in: menuIds } },
            data: { isAvailable: false },
          });
        }
      }

      return waste;
    });

    revalidatePath("/pro/menu");
    return { success: true, data: wasteRecord };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de l'enregistrement de la perte.",
    };
  }
}
