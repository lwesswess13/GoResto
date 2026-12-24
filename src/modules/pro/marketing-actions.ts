"use server";

import { requireTenantAccess } from "@/lib/rbac";
import prisma from "@/lib/prisma";
import { z } from "zod";
import {
  generateSocialCaption,
  suggestReviewReply,
} from "@/lib/ai/marketing";

const CaptionInputSchema = z.object({
  restaurantId: z.string().uuid(),
  dishName: z.string().max(120).optional(),
  language: z.enum(["FR", "DARIJA", "AR"]).default("FR"),
  promoLabel: z.string().max(40).optional(),
});

const ReviewReplyInputSchema = z.object({
  restaurantId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1).max(1500),
  guestName: z.string().max(120).optional(),
});

export async function generateSocialCaptionAction(
  rawInput: z.input<typeof CaptionInputSchema>
) {
  const parsed = CaptionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Paramètres invalides." };
  }

  const { restaurantId, dishName, language, promoLabel } = parsed.data;
  await requireTenantAccess(restaurantId);

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { name: true, neighborhood: true },
  });
  if (!restaurant) {
    return { success: false, error: "Restaurant introuvable." };
  }

  const data = await generateSocialCaption({
    restaurantName: restaurant.name,
    neighborhood: restaurant.neighborhood ?? undefined,
    dishName,
    language,
    promoLabel,
  });

  return { success: true, data };
}

export async function suggestReviewReplyAction(
  rawInput: z.input<typeof ReviewReplyInputSchema>
) {
  const parsed = ReviewReplyInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: "Paramètres invalides." };
  }

  const { restaurantId, rating, comment, guestName } = parsed.data;
  await requireTenantAccess(restaurantId);

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { name: true },
  });
  if (!restaurant) {
    return { success: false, error: "Restaurant introuvable." };
  }

  const data = await suggestReviewReply({
    restaurantName: restaurant.name,
    rating,
    comment,
    guestName,
  });

  return { success: true, reply: data.reply };
}
