"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { DiscountType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const CreatePromotionSchema = z.object({
  restaurantId: z.string().uuid("ID restaurant invalide."),
  name: z.string().trim().min(2, "Nom trop court.").max(80),
  code: z.string().trim().min(2, "Code trop court.").max(30),
  discountType: z.enum(["PERCENT", "FIXED_DZD"]),
  discountValue: z.coerce.number().int().min(1).max(10_000_000),
  minOrderDZD: z.coerce.number().int().min(0).max(10_000_000),
  validUntil: z.string().max(40).optional().nullable(),
});

export async function createPromotionAction(input: {
  restaurantId: string;
  name: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderDZD: number;
  validUntil?: string | null;
}) {
  const parsed = CreatePromotionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Paramètres promo invalides.",
    };
  }

  await requireTenantAccess(parsed.data.restaurantId, "manage_menu");

  const name = parsed.data.name;
  const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const discountValue = parsed.data.discountValue;
  const minOrderDZD = parsed.data.minOrderDZD;

  if (!name || !code) {
    return { success: false, error: "Nom et code promo obligatoires." };
  }
  if (parsed.data.discountType === "PERCENT" && discountValue > 90) {
    return { success: false, error: "La remise en % ne peut pas dépasser 90 %." };
  }

  let validUntilDate: Date | null = null;
  if (parsed.data.validUntil) {
    const dt = new Date(parsed.data.validUntil);
    if (Number.isNaN(dt.getTime())) {
      return { success: false, error: "Date d'expiration invalide." };
    }
    validUntilDate = dt;
  }

  try {
    await prisma.promotion.create({
      data: {
        restaurantId: parsed.data.restaurantId,
        name,
        code,
        discountType: parsed.data.discountType,
        discountValue,
        minOrderDZD,
        validUntil: validUntilDate,
        isActive: true,
      },
    });
    revalidatePath("/pro/promotions");
    revalidatePath("/restaurants");
    return { success: true };
  } catch (err) {
    console.error("createPromotionAction error:", err);
    return {
      success: false,
      error: "Ce code promo existe déjà ou les données sont invalides.",
    };
  }
}

export async function togglePromotionAction(
  restaurantId: string,
  promotionId: string,
  isActive: boolean
) {
  await requireTenantAccess(restaurantId, "manage_menu");

  await prisma.promotion.updateMany({
    where: { id: promotionId, restaurantId },
    data: { isActive },
  });

  revalidatePath("/pro/promotions");
  revalidatePath("/restaurants");
  return { success: true };
}

export async function deletePromotionAction(
  restaurantId: string,
  promotionId: string
) {
  await requireTenantAccess(restaurantId, "manage_menu");

  await prisma.promotion.deleteMany({
    where: { id: promotionId, restaurantId },
  });

  revalidatePath("/pro/promotions");
  revalidatePath("/restaurants");
  return { success: true };
}
