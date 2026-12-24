"use server";

import crypto from "crypto";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { computeOrderTotals } from "@/modules/pos/calculations";
import { formatDZD } from "@/lib/algeria-formatters";
import {
  GOPOINTS_EARN_PROMO,
  GOPOINTS_EARN_STANDARD,
  GOPOINTS_TO_DZD_RATE,
} from "./constants";

const RedeemGoPointsSchema = z.object({
  restaurantId: z.string().uuid(),
  orderId: z.string().uuid(),
  userId: z.string().uuid(),
  pointsToRedeem: z.number().int().min(100).max(50000),
  loyaltyQrToken: z.string().min(6).max(120).optional(),
});

function verifyConstantTimeToken(provided: string, stored: string): boolean {
  const a = Buffer.from(provided.trim(), "utf8");
  const b = Buffer.from(stored.trim(), "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Attribue des GoPoints universels lorsqu'une réservation est honorée (COMPLETED).
 * Idempotent par bookingId pour éviter tout double crédit.
 */
export async function awardGoPointsForCompletedBookingTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string | null;
    restaurantId: string;
    restaurantName: string;
    bookingId: string;
    isPromo?: boolean;
  }
): Promise<{ awarded: number }> {
  if (!params.userId) return { awarded: 0 };

  const existing = await tx.pointTransaction.findFirst({
    where: {
      bookingId: params.bookingId,
      type: "EARNED",
    },
    select: { id: true },
  });
  if (existing) return { awarded: 0 };

  const amount = params.isPromo ? GOPOINTS_EARN_PROMO : GOPOINTS_EARN_STANDARD;

  await tx.user.update({
    where: { id: params.userId },
    data: {
      globalPoints: { increment: amount },
    },
  });

  await tx.pointTransaction.create({
    data: {
      userId: params.userId,
      amount,
      type: "EARNED",
      restaurantId: params.restaurantId,
      bookingId: params.bookingId,
      description: params.isPromo
        ? `Bonus GoPoints (+${amount} pts) — Réservation promo honorée chez ${params.restaurantName}`
        : `GoPoints gagnés (+${amount} pts) — Visite honorée chez ${params.restaurantName}`,
    },
  });

  return { awarded: amount };
}

/**
 * Convertit des GoPoints en remise immédiate sur un ticket POS ouvert
 * (uniquement si le restaurant accepte le programme GoPoints).
 * Le montant est tracé dans TableOrder.goPointsDiscountDZD puis agrégé en Clôture Z
 * pour la compensation GoResto -> Restaurateur.
 */
export async function redeemGoPointsOnOrderAction(
  rawInput: z.input<typeof RedeemGoPointsSchema>
): Promise<{
  success: boolean;
  discountDZD?: number;
  newTotalDZD?: number;
  error?: string;
}> {
  try {
    const parsed = RedeemGoPointsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres de conversion invalides.",
      };
    }

    const { restaurantId, orderId, userId, pointsToRedeem, loyaltyQrToken } = parsed.data;
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Authentification requise." };
    }

    const isSelfRedeem = session.user.id === userId;
    if (!isSelfRedeem) {
      await requireTenantAccess(restaurantId, "operate_pos");

      if (!loyaltyQrToken) {
        return {
          success: false,
          error: "Consentement client requis : scannez ou saisissez le jeton Pass Fidélité du client.",
        };
      }

      const loyaltyPass = await prisma.loyaltyPass.findUnique({
        where: { userId },
        select: { qrCodeToken: true },
      });

      if (!loyaltyPass?.qrCodeToken || !verifyConstantTimeToken(loyaltyQrToken, loyaltyPass.qrCodeToken)) {
        return {
          success: false,
          error: "Jeton Pass Fidélité invalide ou ne correspondant pas au client.",
        };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.findUnique({
        where: { id: restaurantId },
        select: { id: true, name: true, acceptsGoPoints: true },
      });

      if (!restaurant || !restaurant.acceptsGoPoints) {
        throw new Error("Ce restaurant ne participe pas encore au programme GoPoints.");
      }

      const order = await tx.tableOrder.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          restaurantId: true,
          status: true,
          subtotalDZD: true,
          discountDZD: true,
          taxRateBps: true,
          tipDZD: true,
          goPointsUsed: true,
          goPointsDiscountDZD: true,
          reservation: { select: { userId: true } },
        },
      });

      if (!order || order.restaurantId !== restaurantId) {
        throw new Error("Ticket POS introuvable.");
      }
      if (isSelfRedeem && order.reservation?.userId !== userId) {
        await requireTenantAccess(restaurantId, "operate_pos");
      }
      if (order.status === "PAID" || order.status === "CANCELLED" || order.status === "REFUNDED") {
        throw new Error("Impossible d'appliquer des GoPoints sur un ticket déjà clôturé.");
      }

      // Débit atomique du solde GoPoints uniquement si suffisant
      const updatedUser = await tx.user.updateMany({
        where: {
          id: userId,
          globalPoints: { gte: pointsToRedeem },
        },
        data: {
          globalPoints: { decrement: pointsToRedeem },
        },
      });

      if (updatedUser.count === 0) {
        throw new Error("Solde GoPoints insuffisant pour cette conversion.");
      }

      const rawDiscountDZD = pointsToRedeem * GOPOINTS_TO_DZD_RATE;
      const remainingAfterCurrentDiscount = Math.max(
        0,
        order.subtotalDZD - order.discountDZD
      );
      const appliedDiscountDZD = Math.min(
        rawDiscountDZD,
        remainingAfterCurrentDiscount
      );

      if (appliedDiscountDZD <= 0) {
        throw new Error("Le montant restant du ticket est déjà couvert.");
      }

      const nextDiscountDZD = order.discountDZD + appliedDiscountDZD;
      const totals = computeOrderTotals({
        linesTotalDZD: order.subtotalDZD,
        discountDZD: nextDiscountDZD,
        taxRateBps: order.taxRateBps,
        tipDZD: order.tipDZD,
      });

      await tx.tableOrder.update({
        where: { id: order.id },
        data: {
          goPointsUsed: order.goPointsUsed + pointsToRedeem,
          goPointsDiscountDZD: order.goPointsDiscountDZD + appliedDiscountDZD,
          discountDZD: totals.discountDZD,
          taxAmountDZD: totals.taxAmountDZD,
          totalAmountDZD: totals.totalAmountDZD,
        },
      });

      await tx.pointTransaction.create({
        data: {
          userId,
          amount: -pointsToRedeem,
          type: "REDEEMED",
          restaurantId,
          orderId: order.id,
          discountDZD: appliedDiscountDZD,
          description: `Bon GoPoints (-${formatDZD(appliedDiscountDZD)}) utilisé chez ${restaurant.name}`,
        },
      });

      return {
        discountDZD: appliedDiscountDZD,
        newTotalDZD: totals.totalAmountDZD,
      };
    });

    revalidatePath("/pro/pos");
    revalidatePath("/pro/finances");
    revalidatePath("/account/loyalty");

    return {
      success: true,
      discountDZD: result.discountDZD,
      newTotalDZD: result.newTotalDZD,
    };
  } catch (error) {
    console.error("Erreur redeemGoPointsOnOrderAction:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'appliquer les GoPoints sur ce ticket.",
    };
  }
}

/**
 * Récupère le portefeuille GoPoints du client connecté.
 */
export async function getMyGoPointsWalletAction() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      globalPoints: true,
      pointTransactions: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          restaurant: {
            select: { name: true, slug: true },
          },
        },
      },
    },
  });

  if (!user) return null;

  return {
    globalPoints: user.globalPoints,
    estimatedValueDZD: user.globalPoints * GOPOINTS_TO_DZD_RATE,
    transactions: user.pointTransactions,
  };
}

export async function toggleAcceptsGoPointsAction(
  restaurantId: string,
  acceptsGoPoints: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantAccess(restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return { success: false, error: "Action réservée au gérant ou propriétaire." };
    }
    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: { acceptsGoPoints },
    });
    revalidatePath("/pro/settings");
    revalidatePath("/pro/finances");
    return { success: true };
  } catch (error) {
    console.error("Erreur toggleAcceptsGoPointsAction:", error);
    return { success: false, error: "Impossible de modifier le paramètre GoPoints." };
  }
}
