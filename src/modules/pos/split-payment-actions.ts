"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { PaymentMethod } from "@prisma/client";
import { getAlgiersDayBounds } from "@/lib/algiers-time";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emitRealtimeEvent } from "@/lib/realtime";
import { logAuditEvent } from "@/modules/audit/audit-logger";
import { awardGoPointsForCompletedBookingTx } from "@/modules/gopoints/actions";

const ItemPaymentSchema = z.object({
  orderItemId: z.string().uuid(),
  quantity: z.number().int().min(1),
});

const RecordPaymentAtomicSchema = z.object({
  restaurantId: z.string().uuid(),
  orderId: z.string().uuid(),
  amountDZD: z.number().int().positive().max(10_000_000),
  tipDZD: z.number().int().min(0).max(10_000_000).default(0),
  method: z.enum([
    "CASH",
    "CIB",
    "EDAHABIA",
    "GOPOINTS",
    "EDAHABIA_CIB",
    "QR_CODE",
    "LOYALTY_POINTS",
    "OTHER",
  ]),
  cashReceivedDZD: z.number().int().min(0).max(10_000_000).optional(),
  itemPayments: z.array(ItemPaymentSchema).optional(),
  reference: z.string().max(100).optional(),
  clientMutationId: z.string().min(8).max(100).optional(),
});

const GenerateZReportSchema = z.object({
  restaurantId: z.string().uuid(),
  countedCashDZD: z.number().int().min(0).max(10_000_000).optional(),
});

export async function recordPaymentAtomic(
  rawInput: z.input<typeof RecordPaymentAtomicSchema>
): Promise<{
  success: boolean;
  paymentId?: string;
  remainingDZD?: number;
  changeGivenDZD?: number;
  isFullyPaid?: boolean;
  error?: string;
}> {
  try {
    const parsed = RecordPaymentAtomicSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données de paiement invalides.",
      };
    }

    const input = parsed.data;
    await requireTenantAccess(input.restaurantId, "operate_pos");

    if (input.clientMutationId) {
      const existing = await prisma.orderPayment.findUnique({
        where: { clientMutationId: input.clientMutationId },
        include: {
          order: { select: { totalAmountDZD: true, status: true } },
        },
      });
      if (existing) {
        return {
          success: true,
          paymentId: existing.id,
          changeGivenDZD: existing.changeGivenDZD ?? 0,
          isFullyPaid: existing.order.status === "PAID",
        };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.tableOrder.findUnique({
        where: { id: input.orderId },
        include: {
          items: true,
          payments: { where: { status: "COMPLETED" } },
          restaurant: { select: { id: true, name: true } },
          reservation: { select: { id: true, userId: true, promoSlotId: true } },
        },
      });

      if (!order || order.restaurantId !== input.restaurantId) {
        throw new Error("Ticket POS introuvable.");
      }
      if (order.status === "PAID" || order.status === "CANCELLED") {
        throw new Error("Ce ticket est déjà clôturé.");
      }

      const alreadyPaidDZD = order.payments.reduce(
        (sum, p) => sum + p.amountDZD,
        0
      );
      const remainingBefore = Math.max(0, order.totalAmountDZD - alreadyPaidDZD);
      const appliedAmount = Math.min(input.amountDZD, remainingBefore);

      if (appliedAmount <= 0) {
        throw new Error("Le solde restant est déjà de 0 DA.");
      }

      let changeGivenDZD = 0;
      if (input.method === "CASH" && input.cashReceivedDZD !== undefined) {
        const dueWithTip = appliedAmount + input.tipDZD;
        if (input.cashReceivedDZD < dueWithTip) {
          throw new Error("Montant en espèces reçu insuffisant.");
        }
        changeGivenDZD = input.cashReceivedDZD - dueWithTip;
      }

      // Mise à jour paidQuantity pour split bill par article
      if (input.itemPayments && input.itemPayments.length > 0) {
        const itemMap = new Map(order.items.map((i) => [i.id, i]));
        for (const ip of input.itemPayments) {
          const item = itemMap.get(ip.orderItemId);
          if (!item) continue;
          const nextPaidQty = Math.min(
            item.quantity,
            item.paidQuantity + ip.quantity
          );
          await tx.orderItem.update({
            where: { id: item.id },
            data: { paidQuantity: nextPaidQty },
          });
        }
      }

      const payment = await tx.orderPayment.create({
        data: {
          orderId: order.id,
          amountDZD: appliedAmount,
          tipDZD: input.tipDZD,
          cashReceivedDZD: input.cashReceivedDZD ?? null,
          changeGivenDZD: input.method === "CASH" ? changeGivenDZD : null,
          method: input.method as PaymentMethod,
          status: "COMPLETED",
          reference: input.reference ?? null,
          clientMutationId: input.clientMutationId ?? null,
        },
      });

      const remainingDZD = Math.max(0, remainingBefore - appliedAmount);
      const isFullyPaid = remainingDZD === 0;

      if (isFullyPaid) {
        const now = new Date();
        await tx.tableOrder.update({
          where: { id: order.id },
          data: {
            status: "PAID",
            paidAt: now,
            tipDZD: order.tipDZD + input.tipDZD,
          },
        });

        if (order.diningTableId) {
          await tx.diningTable.update({
            where: { id: order.diningTableId },
            data: {
              liveStatus: "FREE",
              activeSessionPin: null,
            },
          });
        }

        if (order.reservation) {
          await tx.reservation.update({
            where: { id: order.reservation.id },
            data: {
              status: "COMPLETED",
              completedAt: now,
              endsAt: now,
              billAmountDZD: order.totalAmountDZD,
            },
          });
          await awardGoPointsForCompletedBookingTx(tx, {
            userId: order.reservation.userId,
            restaurantId: order.restaurantId,
            restaurantName: order.restaurant.name,
            bookingId: order.reservation.id,
            isPromo: Boolean(order.reservation.promoSlotId),
          });
        }

        await emitRealtimeEvent(
          order.restaurantId,
          "ORDER_PAID",
          { orderId: order.id, tableId: order.diningTableId },
          tx
        );
      } else if (input.tipDZD > 0) {
        await tx.tableOrder.update({
          where: { id: order.id },
          data: { tipDZD: order.tipDZD + input.tipDZD },
        });
      }

      return {
        paymentId: payment.id,
        remainingDZD,
        changeGivenDZD,
        isFullyPaid,
      };
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/finances");
    return { success: true, ...result };
  } catch (error) {
    console.error("Erreur recordPaymentAtomic:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer le paiement.",
    };
  }
}

/**
 * Génère et verrouille la Clôture Z journalière avec ventilation par moyen de paiement,
 * pourboires, remises promo, compensation GoPoints et écart de caisse réel.
 */
export async function generateZReport(
  rawInput: z.input<typeof GenerateZReportSchema>
) {
  try {
    const parsed = GenerateZReportSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Paramètres Clôture Z invalides." };
    }

    const { restaurantId, countedCashDZD } = parsed.data;
    const ctx = await requireTenantAccess(restaurantId, "view_finances");

    const now = new Date();
    const { dayStart: todayStart, dayEnd: todayEnd } = getAlgiersDayBounds(now);

    const zReport = await prisma.$transaction(async (tx) => {
      const existingZ = await tx.dailyCashRegister.findUnique({
        where: {
          restaurantId_date: {
            restaurantId,
            date: todayStart,
          },
        },
        select: { id: true, closedAt: true },
      });

      if (existingZ?.closedAt) {
        throw new Error(
          "La Clôture Z de cette journée est déjà verrouillée et ne peut plus être modifiée."
        );
      }

      const paidOrders = await tx.tableOrder.findMany({
        where: {
          restaurantId,
          status: "PAID",
          OR: [
            { paidAt: { gte: todayStart, lte: todayEnd } },
            { paidAt: null, updatedAt: { gte: todayStart, lte: todayEnd } },
          ],
        },
        include: {
          payments: { where: { status: "COMPLETED" } },
          reservation: { select: { covers: true } },
        },
      });

      const totalCoversCount = paidOrders.reduce(
        (sum, ord) => sum + (ord.reservation?.covers ?? 1),
        0
      );

      let totalCashDZD = 0;
      let totalCibDZD = 0;
      let totalEdahabiaDZD = 0;
      let totalCardDZD = 0;
      let totalTipsDZD = 0;
      let totalPromoDiscountDZD = 0;
      let totalGoPointsDiscountDZD = 0;

      for (const ord of paidOrders) {
        totalPromoDiscountDZD += ord.promoDiscountDZD ?? 0;
        totalGoPointsDiscountDZD += ord.goPointsDiscountDZD ?? 0;

        for (const pay of ord.payments) {
          totalTipsDZD += pay.tipDZD ?? 0;
          if (pay.method === "CASH") {
            totalCashDZD += pay.amountDZD;
          } else if (pay.method === "CIB") {
            totalCibDZD += pay.amountDZD;
            totalCardDZD += pay.amountDZD;
          } else if (pay.method === "EDAHABIA") {
            totalEdahabiaDZD += pay.amountDZD;
            totalCardDZD += pay.amountDZD;
          } else if (
            pay.method === "EDAHABIA_CIB" ||
            pay.method === "QR_CODE"
          ) {
            totalCardDZD += pay.amountDZD;
          } else if (
            pay.method === "GOPOINTS" ||
            pay.method === "LOYALTY_POINTS"
          ) {
            totalGoPointsDiscountDZD += pay.amountDZD;
          }
        }
      }

      const cashVarianceDZD =
        countedCashDZD !== undefined ? countedCashDZD - totalCashDZD : null;

      return tx.dailyCashRegister.upsert({
        where: {
          restaurantId_date: {
            restaurantId,
            date: todayStart,
          },
        },
        update: {
          totalCashDZD,
          totalCardDZD,
          totalCibDZD,
          totalEdahabiaDZD,
          totalTipsDZD,
          totalPromoDiscountDZD,
          totalGoPointsDiscountDZD,
          countedCashDZD: countedCashDZD ?? null,
          cashVarianceDZD,
          totalOrdersCount: paidOrders.length,
          closedAt: now,
          closedByUserId: ctx.userId,
        },
        create: {
          restaurantId,
          date: todayStart,
          totalCashDZD,
          totalCardDZD,
          totalCibDZD,
          totalEdahabiaDZD,
          totalTipsDZD,
          totalPromoDiscountDZD,
          totalGoPointsDiscountDZD,
          countedCashDZD: countedCashDZD ?? null,
          cashVarianceDZD,
          totalOrdersCount: paidOrders.length,
          totalCoversCount,
          closedAt: now,
          closedByUserId: ctx.userId,
        },
      });
    });

    await logAuditEvent({
      action: "FINANCIAL_REPORT_GENERATED",
      actorId: ctx.userId,
      resourceId: zReport.id,
      metadata: {
        restaurantId,
        totalCashDZD: zReport.totalCashDZD,
        totalCardDZD: zReport.totalCardDZD,
        totalGoPointsDiscountDZD: zReport.totalGoPointsDiscountDZD,
        cashVarianceDZD: zReport.cashVarianceDZD,
      },
    });

    revalidatePath("/pro/finances");
    return { success: true, data: zReport };
  } catch (error) {
    console.error("Erreur generateZReport:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la Clôture Z.",
    };
  }
}
