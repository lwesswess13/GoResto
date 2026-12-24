"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { DiscountType } from "@prisma/client";
import { revalidatePath } from "next/cache";

export async function createPromotionAction(input: {
  restaurantId: string;
  name: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderDZD: number;
  validUntil?: string | null;
}) {
  await requireTenantAccess(input.restaurantId, "manage_menu");

  const name = input.name.trim();
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const discountValue = Math.max(1, Math.round(input.discountValue));
  const minOrderDZD = Math.max(0, Math.round(input.minOrderDZD));

  if (!name || !code) {
    return { success: false, error: "Nom et code promo obligatoires." };
  }
  if (input.discountType === "PERCENT" && discountValue > 90) {
    return { success: false, error: "La remise en % ne peut pas dépasser 90 %." };
  }

  try {
    await prisma.promotion.create({
      data: {
        restaurantId: input.restaurantId,
        name,
        code,
        discountType: input.discountType,
        discountValue,
        minOrderDZD,
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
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
