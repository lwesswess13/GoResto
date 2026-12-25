"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getAlgiersDayBounds } from "@/lib/algiers-time";
import {
  LoyaltyTier,
  OrderItemStatus,
  OrderType,
  PaymentMethod,
  Prisma,
  TableLiveStatus,
  TableOrderStatus,
} from "@prisma/client";
import { sendPostMealReviewInviteSMS } from "@/lib/notifications";
import { logAuditEvent } from "@/modules/audit/audit-logger";
import { requireTenantAccess } from "@/lib/rbac";
import { checkRateLimit } from "@/lib/rate-limit";
import { signHmacPayload, verifyHmacSignature } from "@/lib/security-guards";
import { emitRealtimeEvent } from "@/lib/realtime";
import {
  computeOrderTotals,
} from "./calculations";
import { loadPricingContext, priceOrderLine } from "./pricing";
import {
  CreatePosOrderInput,
  CreatePosOrderSchema,
  OrderItemInput,
  OrderItemInputSchema,
  RefundOrderSchema,
  RegisterOrderPaymentSchema,
  TableLiveStatusSchema,
  TableOrderStatusSchema,
} from "./schemas";
import { z } from "zod";

export type ActionResponse<T = unknown> = {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
};

function computeLoyaltyTier(points: number): LoyaltyTier {
  if (points >= 1500) return "OR";
  if (points >= 500) return "ARGENT";
  return "BRONZE";
}

/**
 * Décrémente atomiquement le stock des ingrédients liés aux plats commandés
 * et émet une alerte temps réel si le seuil critique est atteint.
 */
async function decrementIngredientsStockTx(
  tx: Prisma.TransactionClient,
  restaurantId: string,
  orderId: string,
  items: { menuItemId: string; quantity: number }[]
): Promise<string[]> {
  const lowStockAlerts: string[] = [];
  const menuIds = Array.from(new Set(items.map((i) => i.menuItemId)));

  const recipes = await tx.menuItemIngredient.findMany({
    where: { menuItemId: { in: menuIds } },
    include: { ingredient: true },
  });

  if (recipes.length === 0) return lowStockAlerts;

  const usageByIngredient = new Map<
    string,
    { delta: number; name: string; minThreshold: number; currentStock: number }
  >();

  for (const item of items) {
    const itemRecipes = recipes.filter((r) => r.menuItemId === item.menuItemId);
    for (const r of itemRecipes) {
      const needed = r.quantityRequired * item.quantity;
      const existing = usageByIngredient.get(r.ingredientId);
      if (existing) {
        existing.delta += needed;
      } else {
        usageByIngredient.set(r.ingredientId, {
          delta: needed,
          name: r.ingredient.name,
          minThreshold: r.ingredient.minThreshold,
          currentStock: r.ingredient.currentStock,
        });
      }
    }
  }

  for (const [ingredientId, info] of usageByIngredient.entries()) {
    const updated = await tx.ingredient.update({
      where: { id: ingredientId },
      data: {
        currentStock: {
          decrement: info.delta,
        },
      },
    });

    await tx.stockMovement.create({
      data: {
        restaurantId,
        ingredientId,
        orderId,
        delta: -info.delta,
        reason: `Consommation commande POS #${orderId.slice(0, 8)}`,
      },
    });

    if (updated.currentStock <= updated.minThreshold) {
      lowStockAlerts.push(
        `${updated.name} (${updated.currentStock} ${updated.unit})`
      );

      // Mode 86 automatique : désactiver les plats dépendant de cet ingrédient critique
      const affectedLinks = await tx.menuItemIngredient.findMany({
        where: { ingredientId },
        select: { menuItemId: true },
      });
      const affectedMenuItemIds = affectedLinks.map((l) => l.menuItemId);
      if (affectedMenuItemIds.length > 0 && updated.currentStock <= 0) {
        await tx.menuItem.updateMany({
          where: { id: { in: affectedMenuItemIds } },
          data: { isAvailable: false },
        });
        await emitRealtimeEvent(
          restaurantId,
          "MENU_AVAILABILITY_CHANGED",
          {
            menuItemIds: affectedMenuItemIds,
            isAvailable: false,
            reason: `Rupture de stock (${updated.name})`,
          },
          tx
        );
      }
    }
  }

  return lowStockAlerts;
}

export async function createPosOrder(
  rawInput: CreatePosOrderInput
): Promise<ActionResponse<{ orderId: string; totalAmountDZD: number }>> {
  try {
    const parsed = CreatePosOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données de commande invalides.",
      };
    }

    const input = parsed.data;
    await requireTenantAccess(input.restaurantId, "operate_pos");

    if (input.clientMutationId) {
      const existingByMutation = await prisma.tableOrder.findUnique({
        where: { clientMutationId: input.clientMutationId },
      });
      if (existingByMutation) {
        return {
          success: true,
          data: {
            orderId: existingByMutation.id,
            totalAmountDZD: existingByMutation.totalAmountDZD,
          },
          message: "Commande déjà synchronisée (idempotence).",
        };
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      if (input.orderType === "DINE_IN" && input.reservationId) {
        const resRecord = await tx.reservation.findUnique({
          where: { id: input.reservationId },
          select: { status: true, restaurantId: true },
        });
        if (
          !resRecord ||
          resRecord.restaurantId !== input.restaurantId ||
          resRecord.status !== "SEATED"
        ) {
          throw new Error(
            "La réservation doit être au statut 'Assis à table' (SEATED) avant de créer une commande sur place."
          );
        }
      }

      if (input.tableId) {
        const tableRecord = await tx.diningTable.findFirst({
          where: { id: input.tableId, restaurantId: input.restaurantId },
          select: { id: true },
        });
        if (!tableRecord) {
          throw new Error("Table introuvable pour cet établissement.");
        }
      }

      if (input.customerId) {
        const customerRecord = await tx.customer.findFirst({
          where: { id: input.customerId, restaurantId: input.restaurantId },
          select: { id: true },
        });
        if (!customerRecord) {
          throw new Error("Client introuvable pour cet établissement.");
        }
      }

      if (input.orderType === "DINE_IN" && input.tableId) {
        const activeOrderOnTable = await tx.tableOrder.findFirst({
          where: {
            diningTableId: input.tableId,
            restaurantId: input.restaurantId,
            status: {
              in: [
                "DRAFT",
                "SUBMITTED",
                "OPEN",
                "IN_PREPARATION",
                "READY",
                "SERVED",
                "BILL_PRINTED",
                "BILLED",
              ],
            },
          },
        });
        if (activeOrderOnTable && input.items.length === 0) {
          return {
            order: activeOrderOnTable,
            lowStockAlerts: [] as string[],
          };
        }
      }

      const menuIds = Array.from(
        new Set(input.items.map((i) => i.menuItemId))
      );
      const pricingCtx =
        menuIds.length > 0
          ? await loadPricingContext(tx, input.restaurantId, menuIds)
          : new Map();

      let linesTotalDZD = 0;
      const preparedItems: {
        menuItemId: string;
        variantId: string | null;
        variantName: string | null;
        modifiersJson: Prisma.InputJsonValue;
        station: "HOT_KITCHEN" | "COLD_KITCHEN" | "BAR" | "PASTRY" | "GRILL";
        quantity: number;
        unitPriceDZD: number;
        totalPriceDZD: number;
        notes: string | null;
      }[] = [];

      for (const item of input.items) {
        const { dbItem, variant, modifiers, unitPriceDZD } = priceOrderLine(
          pricingCtx,
          item
        );
        const totalPriceDZD = unitPriceDZD * item.quantity;
        linesTotalDZD += totalPriceDZD;

        preparedItems.push({
          menuItemId: dbItem.id,
          variantId: variant?.id ?? null,
          variantName: variant?.name ?? null,
          modifiersJson: modifiers as unknown as Prisma.InputJsonValue,
          station: dbItem.station,
          quantity: item.quantity,
          unitPriceDZD,
          totalPriceDZD,
          notes: item.notes?.trim() || null,
        });
      }

      // Intégration PromoSlot automatique si la table provient d'une réservation avec créneau promo
      let linkedPromoSlotId: string | null = null;
      let linkedPromoPercent: number | null = null;
      let promoDiscountDZD = 0;

      if (input.reservationId) {
        const linkedRes = await tx.reservation.findUnique({
          where: { id: input.reservationId },
          include: { promoSlot: true },
        });
        if (linkedRes?.promoSlot && (linkedRes.promoDiscountPercent ?? linkedRes.promoSlot.discountPercent) > 0) {
          const pct = linkedRes.promoDiscountPercent ?? linkedRes.promoSlot.discountPercent;
          linkedPromoSlotId = linkedRes.promoSlot.id;
          linkedPromoPercent = pct;

          let eligibleSubtotal = linesTotalDZD;
          if (linkedRes.promoSlot.appliesTo === "FOOD_ONLY") {
            eligibleSubtotal = preparedItems
              .filter((pi) => pi.station !== "BAR")
              .reduce((sum, pi) => sum + pi.totalPriceDZD, 0);
          } else if (
            linkedRes.promoSlot.appliesTo === "SELECTED_ITEMS" &&
            linkedRes.promoSlot.selectedItemIds.length > 0
          ) {
            const allowed = new Set(linkedRes.promoSlot.selectedItemIds);
            eligibleSubtotal = preparedItems
              .filter((pi) => allowed.has(pi.menuItemId))
              .reduce((sum, pi) => sum + pi.totalPriceDZD, 0);
          }
          promoDiscountDZD = Math.round((eligibleSubtotal * pct) / 100);
        }
      }

      const totals = computeOrderTotals({
        linesTotalDZD,
        discountDZD: input.discountDZD + promoDiscountDZD,
        taxRateBps: input.taxRateBps,
        tipDZD: 0,
      });

      const initialStatus: TableOrderStatus =
        preparedItems.length > 0 ? "IN_PREPARATION" : "OPEN";

      const createdOrder = await tx.tableOrder.create({
        data: {
          restaurantId: input.restaurantId,
          diningTableId: input.tableId ?? null,
          reservationId: input.reservationId ?? null,
          customerId: input.customerId ?? null,
          orderType: input.orderType as OrderType,
          status: initialStatus,
          note: input.note?.trim() || null,
          deliveryAddress: input.deliveryAddress?.trim() || null,
          deliveryPhone: input.deliveryPhone?.trim() || null,
          clientMutationId: input.clientMutationId ?? null,
          subtotalDZD: totals.subtotalDZD,
          discountDZD: totals.discountDZD,
          promoSlotId: linkedPromoSlotId,
          promoDiscountPercent: linkedPromoPercent,
          promoDiscountDZD,
          taxRateBps: input.taxRateBps,
          taxAmountDZD: totals.taxAmountDZD,
          tipDZD: totals.tipDZD,
          totalAmountDZD: totals.totalAmountDZD,
          submittedAt: preparedItems.length > 0 ? new Date() : null,
        },
      });

      if (preparedItems.length > 0) {
        await tx.orderItem.createMany({
          data: preparedItems.map((pi) => ({
            orderId: createdOrder.id,
            menuItemId: pi.menuItemId,
            variantId: pi.variantId,
            variantName: pi.variantName,
            modifiersJson: pi.modifiersJson,
            station: pi.station,
            quantity: pi.quantity,
            unitPriceDZD: pi.unitPriceDZD,
            totalPriceDZD: pi.totalPriceDZD,
            status: "QUEUED",
            notes: pi.notes,
          })),
        });
      }

      if (input.tableId) {
        await tx.diningTable.update({
          where: { id: input.tableId },
          data: { liveStatus: "OCCUPIED" },
        });
      }

      if (input.reservationId) {
        await tx.reservation.update({
          where: { id: input.reservationId },
          data: {
            status: "SEATED",
            tableId: input.tableId ?? undefined,
            seatedAt: new Date(),
          },
        });
      }

      const lowStockAlerts =
        preparedItems.length > 0
          ? await decrementIngredientsStockTx(
              tx,
              input.restaurantId,
              createdOrder.id,
              preparedItems.map((i) => ({
                menuItemId: i.menuItemId,
                quantity: i.quantity,
              }))
            )
          : [];

      await emitRealtimeEvent(
        input.restaurantId,
        preparedItems.length > 0 ? "ORDER_SUBMITTED" : "ORDER_CREATED",
        {
          orderId: createdOrder.id,
          tableId: input.tableId ?? null,
          orderType: input.orderType,
          totalAmountDZD: createdOrder.totalAmountDZD,
        },
        tx
      );

      if (lowStockAlerts.length > 0) {
        await emitRealtimeEvent(
          input.restaurantId,
          "STOCK_LOW_ALERT",
          { items: lowStockAlerts },
          tx
        );
      }

      return { order: createdOrder, lowStockAlerts };
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/finances");

    return {
      success: true,
      data: {
        orderId: result.order.id,
        totalAmountDZD: result.order.totalAmountDZD,
      },
      message: "Commande créée avec succès.",
    };
  } catch (error) {
    console.error("Erreur createPosOrder:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de créer la commande.",
    };
  }
}

export async function openTableOrder(
  tableId: string,
  restaurantId: string,
  reservationId?: string
): Promise<ActionResponse<{ orderId: string }>> {
  const res = await createPosOrder({
    restaurantId,
    orderType: "DINE_IN",
    tableId,
    reservationId: reservationId ?? null,
    taxRateBps: 0,
    discountDZD: 0,
    items: [],
  });

  if (!res.success || !res.data) {
    return { success: false, error: res.error };
  }

  return {
    success: true,
    data: { orderId: res.data.orderId },
    message: "Commande de table ouverte.",
  };
}

export async function addItemsToOrder(
  orderId: string,
  items: OrderItemInput[] | { menuItemId: string; quantity: number; notes?: string }[],
  options?: {
    discountDZD?: number;
    tipDZD?: number;
    clientMutationId?: string;
  }
): Promise<ActionResponse<{ totalAmountDZD: number }>> {
  try {
    const validatedItems = z.array(OrderItemInputSchema).min(1).safeParse(items);
    if (!validatedItems.success) {
      return {
        success: false,
        error: "Articles de commande invalides ou vides.",
      };
    }

    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
      include: { reservation: true },
    });

    if (!order) {
      return { success: false, error: "Commande introuvable." };
    }

    await requireTenantAccess(order.restaurantId, "operate_pos");

    if (
      order.status === "PAID" ||
      order.status === "CANCELLED" ||
      order.status === "REFUNDED"
    ) {
      return { success: false, error: "Cette commande est déjà clôturée." };
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const menuIds = Array.from(
        new Set(validatedItems.data.map((i) => i.menuItemId))
      );
      const pricingCtx = await loadPricingContext(
        tx,
        order.restaurantId,
        menuIds
      );

      for (const item of validatedItems.data) {
        const { dbItem, variant, modifiers, unitPriceDZD } = priceOrderLine(
          pricingCtx,
          item
        );

        await tx.orderItem.create({
          data: {
            orderId,
            menuItemId: dbItem.id,
            variantId: variant?.id ?? null,
            variantName: variant?.name ?? null,
            modifiersJson: modifiers as unknown as Prisma.InputJsonValue,
            station: dbItem.station,
            quantity: item.quantity,
            unitPriceDZD,
            totalPriceDZD: unitPriceDZD * item.quantity,
            status: "QUEUED",
            notes: item.notes?.trim() || null,
          },
        });
      }

      const allItems = await tx.orderItem.findMany({
        where: { orderId },
      });

      const linesTotalDZD = allItems.reduce(
        (acc, curr) => acc + curr.unitPriceDZD * curr.quantity,
        0
      );

      let promoDiscountDZD = order.promoDiscountDZD ?? 0;
      if (order.promoSlotId && order.promoDiscountPercent && order.promoDiscountPercent > 0) {
        const promoSlot = await tx.promoSlot.findUnique({
          where: { id: order.promoSlotId },
        });
        if (promoSlot) {
          let eligibleSubtotal = linesTotalDZD;
          if (promoSlot.appliesTo === "FOOD_ONLY") {
            eligibleSubtotal = allItems
              .filter((i) => i.station !== "BAR")
              .reduce((acc, curr) => acc + curr.unitPriceDZD * curr.quantity, 0);
          } else if (
            promoSlot.appliesTo === "SELECTED_ITEMS" &&
            promoSlot.selectedItemIds.length > 0
          ) {
            const allowed = new Set(promoSlot.selectedItemIds);
            eligibleSubtotal = allItems
              .filter((i) => allowed.has(i.menuItemId))
              .reduce((acc, curr) => acc + curr.unitPriceDZD * curr.quantity, 0);
          }
          promoDiscountDZD = Math.round((eligibleSubtotal * order.promoDiscountPercent) / 100);
        }
      }

      const baseOtherDiscount = Math.max(
        0,
        (options?.discountDZD ?? order.discountDZD) - (order.promoDiscountDZD ?? 0)
      );

      const totals = computeOrderTotals({
        linesTotalDZD,
        discountDZD: baseOtherDiscount + promoDiscountDZD,
        taxRateBps: order.taxRateBps,
        tipDZD: options?.tipDZD ?? order.tipDZD,
      });

      const updated = await tx.tableOrder.update({
        where: { id: orderId },
        data: {
          subtotalDZD: totals.subtotalDZD,
          discountDZD: totals.discountDZD,
          promoDiscountDZD,
          taxAmountDZD: totals.taxAmountDZD,
          tipDZD: totals.tipDZD,
          totalAmountDZD: totals.totalAmountDZD,
          status: "IN_PREPARATION",
          submittedAt: order.submittedAt ?? new Date(),
        },
      });

      const lowStockAlerts = await decrementIngredientsStockTx(
        tx,
        order.restaurantId,
        orderId,
        validatedItems.data.map((i) => ({
          menuItemId: i.menuItemId,
          quantity: i.quantity,
        }))
      );

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_SUBMITTED",
        {
          orderId,
          tableId: order.diningTableId,
          totalAmountDZD: updated.totalAmountDZD,
        },
        tx
      );

      if (lowStockAlerts.length > 0) {
        await emitRealtimeEvent(
          order.restaurantId,
          "STOCK_LOW_ALERT",
          { items: lowStockAlerts },
          tx
        );
      }

      return updated;
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/finances");
    if (order.reservation?.referenceNumber) {
      revalidatePath(`/reservation/${order.reservation.referenceNumber}/pass`);
    }

    return {
      success: true,
      data: { totalAmountDZD: updatedOrder.totalAmountDZD },
      message: "Articles envoyés en cuisine.",
    };
  } catch (error) {
    console.error("Erreur addItemsToOrder:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de l'ajout des plats.",
    };
  }
}

export async function transitionOrderStatus(
  orderId: string,
  nextStatus: TableOrderStatus
): Promise<ActionResponse> {
  try {
    const parsedStatus = TableOrderStatusSchema.safeParse(nextStatus);
    if (!parsedStatus.success) {
      return { success: false, error: "Statut de commande invalide." };
    }

    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      return { success: false, error: "Commande introuvable." };
    }

    if (order.status === "CANCELLED" || order.status === "REFUNDED") {
      return {
        success: false,
        error: `Impossible de clôturer une commande au statut ${order.status}.`,
      };
    }

    if (
      parsedStatus.data === "READY" ||
      parsedStatus.data === "READY_FOR_PICKUP"
    ) {
      try {
        await requireTenantAccess(order.restaurantId, "operate_pos");
      } catch {
        await requireTenantAccess(order.restaurantId, "operate_kds");
      }
    } else {
      await requireTenantAccess(order.restaurantId, "operate_pos");
    }

    await prisma.$transaction(async (tx) => {
      const updateData: Prisma.TableOrderUpdateInput = {
        status: parsedStatus.data,
      };
      if (parsedStatus.data === "SUBMITTED" && !order.submittedAt) {
        updateData.submittedAt = new Date();
      }
      if (
        (parsedStatus.data === "BILLED" ||
          parsedStatus.data === "BILL_PRINTED") &&
        !order.billedAt
      ) {
        updateData.billedAt = new Date();
      }
      if (parsedStatus.data === "PAID" && !order.paidAt) {
        updateData.paidAt = new Date();
      }

      await tx.tableOrder.update({
        where: { id: orderId },
        data: updateData,
      });

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_UPDATED",
        { orderId, status: parsedStatus.data, tableId: order.diningTableId },
        tx
      );
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    return { success: true, message: `Statut mis à jour : ${nextStatus}` };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de changer le statut.",
    };
  }
}

export async function updateOrderItemStatus(
  itemId: string,
  status: OrderItemStatus
): Promise<ActionResponse> {
  try {
    const orderItem = await prisma.orderItem.findUnique({
      where: { id: itemId },
      include: {
        order: {
          include: { reservation: true },
        },
      },
    });

    if (!orderItem) {
      return { success: false, error: "Ligne de commande introuvable." };
    }

    await requireTenantAccess(orderItem.order.restaurantId, "operate_kds");

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      const itemUpdate: Prisma.OrderItemUpdateInput = { status };
      if (status === "COOKING" && !orderItem.startedAt) {
        itemUpdate.startedAt = now;
      } else if (status === "READY" && !orderItem.readyAt) {
        itemUpdate.readyAt = now;
      } else if (status === "SERVED" && !orderItem.servedAt) {
        itemUpdate.servedAt = now;
      }

      await tx.orderItem.update({
        where: { id: itemId },
        data: itemUpdate,
      });

      const remainingItems = await tx.orderItem.findMany({
        where: { orderId: orderItem.orderId },
      });

      const effectiveStatus = (id: string, current: OrderItemStatus) =>
        id === itemId ? status : current;

      const allServed =
        remainingItems.length > 0 &&
        remainingItems.every(
          (i) => effectiveStatus(i.id, i.status) === "SERVED"
        );

      const allReadyOrServed =
        remainingItems.length > 0 &&
        remainingItems.every((i) => {
          const st = effectiveStatus(i.id, i.status);
          return st === "READY" || st === "SERVED";
        });

      if (allServed) {
        await tx.tableOrder.update({
          where: { id: orderItem.orderId },
          data: {
            status:
              orderItem.order.orderType === "TAKEAWAY"
                ? "READY_FOR_PICKUP"
                : "SERVED",
          },
        });
      } else if (allReadyOrServed && orderItem.order.status === "IN_PREPARATION") {
        await tx.tableOrder.update({
          where: { id: orderItem.orderId },
          data: {
            status:
              orderItem.order.orderType === "TAKEAWAY"
                ? "READY_FOR_PICKUP"
                : "READY",
          },
        });
      } else if (
        (status === "COOKING" || status === "QUEUED") &&
        (orderItem.order.status === "OPEN" ||
          orderItem.order.status === "SUBMITTED")
      ) {
        await tx.tableOrder.update({
          where: { id: orderItem.orderId },
          data: { status: "IN_PREPARATION" },
        });
      }

      await emitRealtimeEvent(
        orderItem.order.restaurantId,
        "ORDER_ITEM_UPDATED",
        {
          orderId: orderItem.orderId,
          itemId,
          status,
          station: orderItem.station,
        },
        tx
      );
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    if (orderItem.order.reservation?.referenceNumber) {
      revalidatePath(
        `/reservation/${orderItem.order.reservation.referenceNumber}/pass`
      );
    }

    return {
      success: true,
      message: `Statut du plat mis à jour : ${status}`,
    };
  } catch (error) {
    console.error("Erreur updateOrderItemStatus:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Erreur de mise à jour KDS.",
    };
  }
}

export async function registerOrderPayment(
  orderId: string,
  amountDZD: number,
  method: PaymentMethod,
  options?: {
    tipDZD?: number;
    clientMutationId?: string;
    cashReceivedDZD?: number;
    changeGivenDZD?: number;
  }
): Promise<ActionResponse<{ remainingDZD: number; isFullyPaid: boolean }>> {
  try {
    const parsed = RegisterOrderPaymentSchema.safeParse({
      orderId,
      amountDZD: Math.round(amountDZD),
      tipDZD: options?.tipDZD ?? 0,
      cashReceivedDZD:
        options?.cashReceivedDZD !== undefined
          ? Math.round(options.cashReceivedDZD)
          : undefined,
      changeGivenDZD:
        options?.changeGivenDZD !== undefined
          ? Math.round(options.changeGivenDZD)
          : undefined,
      method,
      clientMutationId: options?.clientMutationId,
    });

    if (!parsed.success) {
      return {
        success: false,
        error:
          parsed.error.issues[0]?.message ??
          "Le montant ou le moyen de paiement est invalide.",
      };
    }

    const orderMeta = await prisma.tableOrder.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        restaurantId: true,
        reservation: { select: { referenceNumber: true } },
      },
    });

    if (!orderMeta) {
      return { success: false, error: "Commande introuvable." };
    }

    await requireTenantAccess(orderMeta.restaurantId, "operate_pos");

    const txOutcome = await prisma.$transaction(async (tx) => {
      const order = await tx.tableOrder.findUnique({
        where: { id: orderId },
        include: { payments: true, reservation: true },
      });

      if (!order) {
        return { error: "Commande introuvable." as const };
      }

      if (
        order.status === "PAID" ||
        order.status === "CANCELLED" ||
        order.status === "REFUNDED"
      ) {
        return {
          error: `Impossible d'encaisser une commande au statut ${order.status}.`,
        };
      }

      if (parsed.data.clientMutationId) {
        const existingPay = await tx.orderPayment.findUnique({
          where: { clientMutationId: parsed.data.clientMutationId },
        });
        if (existingPay) {
          const totalPaid = order.payments.reduce(
            (sum, p) => (p.status === "COMPLETED" ? sum + p.amountDZD : sum),
            0
          );
          const remainingDZD = Math.max(0, order.totalAmountDZD - totalPaid);
          return {
            alreadySynced: true as const,
            remainingDZD,
            isFullyPaid: remainingDZD === 0 && order.totalAmountDZD > 0,
          };
        }
      }

      await tx.orderPayment.create({
        data: {
          orderId,
          amountDZD: parsed.data.amountDZD,
          tipDZD: parsed.data.tipDZD,
          cashReceivedDZD: parsed.data.cashReceivedDZD ?? null,
          changeGivenDZD: parsed.data.changeGivenDZD ?? null,
          method: parsed.data.method,
          status: "COMPLETED",
          reference: `PAY-${Date.now().toString().slice(-6)}`,
          clientMutationId: parsed.data.clientMutationId ?? null,
        },
      });

      const allPayments = await tx.orderPayment.findMany({
        where: { orderId, status: "COMPLETED" },
      });

      const totalPaid = allPayments.reduce((sum, p) => sum + p.amountDZD, 0);
      const totalTips = allPayments.reduce((sum, p) => sum + p.tipDZD, 0);
      const newOrderTotal = order.subtotalDZD - order.discountDZD + order.taxAmountDZD + totalTips;

      const remainingDZD = Math.max(0, newOrderTotal - totalPaid);
      const isFullyPaid = totalPaid >= newOrderTotal && newOrderTotal > 0;

      await tx.tableOrder.update({
        where: { id: orderId },
        data: {
          tipDZD: totalTips,
          totalAmountDZD: newOrderTotal,
          status: isFullyPaid ? "PAID" : "BILLED",
          billedAt: order.billedAt ?? new Date(),
          paidAt: isFullyPaid ? new Date() : null,
        },
      });

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_PAID",
        {
          orderId,
          tableId: order.diningTableId,
          amountDZD: parsed.data.amountDZD,
          method: parsed.data.method,
          isFullyPaid,
          remainingDZD,
        },
        tx
      );

      return { remainingDZD, isFullyPaid };
    });

    if ("error" in txOutcome && txOutcome.error) {
      return { success: false, error: txOutcome.error };
    }
    if ("alreadySynced" in txOutcome && txOutcome.alreadySynced) {
      return {
        success: true,
        data: {
          remainingDZD: txOutcome.remainingDZD,
          isFullyPaid: txOutcome.isFullyPaid,
        },
        message: "Paiement déjà synchronisé.",
      };
    }
    const result = {
      remainingDZD: txOutcome.remainingDZD!,
      isFullyPaid: txOutcome.isFullyPaid!,
    };
    const order = orderMeta;

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/finances");
    if (order.reservation?.referenceNumber) {
      revalidatePath(`/reservation/${order.reservation.referenceNumber}/pass`);
    }

    return {
      success: true,
      data: result,
      message: result.isFullyPaid
        ? "Addition intégralement réglée."
        : `Paiement partiel enregistré. Reste à payer : ${result.remainingDZD} DA.`,
    };
  } catch (error) {
    console.error("Erreur registerOrderPayment:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de l'encaissement.",
    };
  }
}

export async function refundOrder(
  orderId: string,
  reason: string
): Promise<ActionResponse> {
  try {
    const parsed = RefundOrderSchema.safeParse({ orderId, reason });
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Motif de remboursement invalide.",
      };
    }

    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
    });
    if (!order) return { success: false, error: "Commande introuvable." };

    await requireTenantAccess(order.restaurantId, "process_refunds");

    await prisma.$transaction(async (tx) => {
      await tx.orderPayment.updateMany({
        where: { orderId },
        data: { status: "REFUNDED" },
      });

      await tx.tableOrder.update({
        where: { id: orderId },
        data: {
          status: "REFUNDED",
          note: `${order.note ? order.note + " | " : ""}Remboursé: ${parsed.data.reason}`,
        },
      });

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_REFUNDED",
        { orderId, reason: parsed.data.reason },
        tx
      );
    });

    revalidatePath("/pro");
    revalidatePath("/pro/finances");
    return { success: true, message: "Commande remboursée avec succès." };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors du remboursement.",
    };
  }
}

export async function updateTableLiveStatus(
  tableId: string,
  liveStatus: TableLiveStatus
): Promise<ActionResponse> {
  try {
    const parsed = TableLiveStatusSchema.safeParse(liveStatus);
    if (!parsed.success) {
      return { success: false, error: "Statut de table invalide." };
    }

    const table = await prisma.diningTable.findUnique({
      where: { id: tableId },
    });
    if (!table) return { success: false, error: "Table introuvable." };

    await requireTenantAccess(table.restaurantId, "manage_tables");

    await prisma.$transaction(async (tx) => {
      await tx.diningTable.update({
        where: { id: tableId },
        data: { liveStatus: parsed.data },
      });

      await emitRealtimeEvent(
        table.restaurantId,
        "TABLE_STATUS_CHANGED",
        { tableId, liveStatus: parsed.data },
        tx
      );
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    return { success: true, message: `Table passée en statut ${liveStatus}.` };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la mise à jour de la table.",
    };
  }
}

export async function closeAndFreeTable(
  tableId: string,
  orderId: string
): Promise<ActionResponse> {
  try {
    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
        reservation: true,
        restaurant: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!order) {
      return { success: false, error: "Commande introuvable." };
    }

    if (order.status === "CANCELLED" || order.status === "REFUNDED") {
      return {
        success: false,
        error: `Impossible de clôturer une commande au statut ${order.status}.`,
      };
    }

    await requireTenantAccess(order.restaurantId, "operate_pos");

    await prisma.$transaction(async (tx) => {
      const totalPaid = order.payments.reduce(
        (sum, p) => (p.status === "COMPLETED" ? sum + p.amountDZD : sum),
        0
      );

      if (order.totalAmountDZD > totalPaid) {
        await tx.orderPayment.create({
          data: {
            orderId,
            amountDZD: order.totalAmountDZD - totalPaid,
            method: "CASH",
            status: "COMPLETED",
            reference: `AUTO-CLOSE-${Date.now().toString().slice(-6)}`,
          },
        });
      }

      await tx.tableOrder.update({
        where: { id: orderId },
        data: { status: "PAID", paidAt: new Date() },
      });

      await tx.orderItem.updateMany({
        where: { orderId },
        data: { status: "SERVED", servedAt: new Date() },
      });

      if (tableId) {
        await tx.diningTable.updateMany({
          where: { id: tableId, restaurantId: order.restaurantId },
          data: { liveStatus: "DIRTY_CLEANING" },
        });
      }

      if (order.customerId && order.totalAmountDZD > 0) {
        await tx.customer.updateMany({
          where: { id: order.customerId, restaurantId: order.restaurantId },
          data: {
            totalVisits: { increment: 1 },
            totalSpentDZD: { increment: order.totalAmountDZD },
            lastVisitAt: new Date(),
          },
        });
      }

      if (order.reservationId && order.reservation) {
        await tx.reservation.update({
          where: { id: order.reservationId },
          data: {
            status: "COMPLETED",
            billAmountDZD: order.totalAmountDZD,
            completedAt: new Date(),
          },
        });

        if (order.reservation.userId && order.totalAmountDZD > 0) {
          const pointsEarned = Math.max(
            10,
            Math.floor(order.totalAmountDZD / 100)
          );

          const existingPass = await tx.loyaltyPass.findUnique({
            where: { userId: order.reservation.userId },
          });

          const newBalance =
            (existingPass?.pointsBalance || 0) + pointsEarned;
          const newTier = computeLoyaltyTier(newBalance);

          const loyaltyPass = await tx.loyaltyPass.upsert({
            where: { userId: order.reservation.userId },
            update: {
              pointsBalance: newBalance,
              tierStatus: newTier,
              visitsCount: { increment: 1 },
              totalSpentDZD: { increment: order.totalAmountDZD },
            },
            create: {
              userId: order.reservation.userId,
              qrCodeToken: `GR-PASS-${order.reservation.userId
                .slice(0, 8)
                .toUpperCase()}`,
              pointsBalance: pointsEarned,
              tierStatus: newTier,
              visitsCount: 1,
              totalSpentDZD: order.totalAmountDZD,
            },
          });

          await tx.loyaltyHistory.create({
            data: {
              loyaltyPassId: loyaltyPass.id,
              restaurantId: order.restaurantId,
              pointsDelta: pointsEarned,
              reason: `Repas honoré chez ${order.restaurant.name} (${order.totalAmountDZD.toLocaleString("fr-DZ")} DA)`,
            },
          });
        }
      }

      await emitRealtimeEvent(
        order.restaurantId,
        "TABLE_STATUS_CHANGED",
        { tableId, liveStatus: "DIRTY_CLEANING", orderId },
        tx
      );
    });

    if (order.reservation) {
      await sendPostMealReviewInviteSMS({
        customerName: order.reservation.guestName,
        customerPhone: order.reservation.guestPhone,
        restaurantName: order.restaurant.name,
        restaurantSlug: order.restaurant.slug,
        referenceCode: order.reservation.referenceNumber,
        billAmountDZD: order.totalAmountDZD,
      });
    }

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/finances");
    revalidatePath("/account/loyalty");
    revalidatePath("/account/reservations");
    if (order.reservation?.referenceNumber) {
      revalidatePath(`/reservation/${order.reservation.referenceNumber}/pass`);
    }

    return {
      success: true,
      message: `Table libérée (à nettoyer) et commande clôturée (${order.totalAmountDZD} DA).`,
    };
  } catch (error) {
    console.error("Erreur closeAndFreeTable:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de libérer la table.",
    };
  }
}

export async function generateDailyZReport(
  restaurantId: string
): Promise<
  ActionResponse<{
    id: string;
    totalCashDZD: number;
    totalCardDZD: number;
    totalOrdersCount: number;
    totalCoversCount: number;
    closedAt: Date;
  }>
> {
  try {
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
          status: { in: ["PAID", "COMPLETED"] },
          isNoShow: false,
          OR: [
            { paidAt: { gte: todayStart, lte: todayEnd } },
            { paidAt: null, updatedAt: { gte: todayStart, lte: todayEnd } },
          ],
        },
        include: {
          payments: { where: { status: "COMPLETED" } },
          reservation: true,
        },
      });

      let totalCashDZD = 0;
      let totalCardDZD = 0;
      let totalCibDZD = 0;
      let totalEdahabiaDZD = 0;
      let totalGoPointsDiscountDZD = 0;

      for (const ord of paidOrders) {
        totalGoPointsDiscountDZD += ord.goPointsDiscountDZD ?? 0;
        if (ord.payments.length === 0) {
          totalCashDZD += ord.totalAmountDZD;
        } else {
          for (const pay of ord.payments) {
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
            } else {
              totalCashDZD += pay.amountDZD;
            }
          }
        }
      }

      const completedReservations = await tx.reservation.findMany({
        where: {
          restaurantId,
          status: "COMPLETED",
          date: { gte: todayStart, lte: todayEnd },
        },
      });

      const standaloneReservations = completedReservations.filter(
        (r) => !paidOrders.some((o) => o.reservationId === r.id)
      );
      totalCashDZD += standaloneReservations.reduce(
        (sum, r) => sum + (r.billAmountDZD || 0),
        0
      );

      const reservationCovers = completedReservations.reduce(
        (sum, r) => sum + r.covers,
        0
      );

      const walkInOrdersCount = paidOrders.filter(
        (o) => !o.reservationId
      ).length;
      const totalCoversCount = reservationCovers + walkInOrdersCount * 2;
      const totalOrdersCount = paidOrders.length + standaloneReservations.length;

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
          totalGoPointsDiscountDZD,
          totalOrdersCount,
          totalCoversCount,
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
          totalGoPointsDiscountDZD,
          totalOrdersCount,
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
        totalOrdersCount: zReport.totalOrdersCount,
      },
    });

    revalidatePath("/pro/finances");

    return {
      success: true,
      data: zReport,
      message: "Clôture Z journalière générée et verrouillée avec succès.",
    };
  } catch (error) {
    console.error("Erreur generateDailyZReport:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la génération de la Clôture Z.",
    };
  }
}

function normalizeCustomerPhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, "").trim();
}

export async function confirmTakeawayPickup(
  orderId: string,
  enteredCode?: string,
  paymentMethod: PaymentMethod = "CASH"
): Promise<ActionResponse> {
  try {
    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
      include: { payments: { where: { status: "COMPLETED" } } },
    });
    if (!order) {
      return { success: false, error: "Commande introuvable." };
    }

    try {
      await requireTenantAccess(order.restaurantId, "operate_pos");
    } catch {
      await requireTenantAccess(order.restaurantId, "operate_kds");
    }

    if (enteredCode && enteredCode.trim().length > 0 && order.pickupCode) {
      const normalizedInput = enteredCode.replace(/^#/, "").trim().toUpperCase();
      const normalizedStored = order.pickupCode
        .replace(/^#/, "")
        .trim()
        .toUpperCase();
      if (normalizedInput !== normalizedStored) {
        return {
          success: false,
          error: `Code de retrait incorrect (attendu : #${normalizedStored}).`,
        };
      }
    }

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.orderItem.updateMany({
        where: {
          orderId,
          status: { in: ["QUEUED", "COOKING", "READY"] },
        },
        data: { status: "SERVED", servedAt: now },
      });

      await tx.tableOrder.update({
        where: { id: orderId },
        data: {
          status: "COMPLETED",
          paidAt: order.paidAt ?? now,
        },
      });

      if (order.payments.length === 0 && order.totalAmountDZD > 0) {
        await tx.orderPayment.create({
          data: {
            orderId,
            amountDZD: order.totalAmountDZD,
            tipDZD: 0,
            method: paymentMethod,
            status: "COMPLETED",
          },
        });
      }

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_UPDATED",
        { orderId, status: "COMPLETED" },
        tx
      );
    });

    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    return { success: true, message: "Retrait validé (commande remise)." };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de valider le retrait.",
    };
  }
}

export async function markTakeawayNoShow(
  orderId: string
): Promise<ActionResponse> {
  try {
    const order = await prisma.tableOrder.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      return { success: false, error: "Commande introuvable." };
    }

    try {
      await requireTenantAccess(order.restaurantId, "operate_pos");
    } catch {
      await requireTenantAccess(order.restaurantId, "operate_kds");
    }

    if (order.isNoShow) {
      return { success: false, error: "Cette commande est déjà marquée No-Show." };
    }

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.tableOrder.update({
        where: { id: orderId },
        data: {
          isNoShow: true,
          status: "CANCELLED",
        },
      });

      if (order.customerPhone) {
        const phone = normalizeCustomerPhone(order.customerPhone);
        const existing = await tx.customerTrust.findUnique({
          where: { phone },
        });
        const nextCount = (existing?.noShowCount ?? 0) + 1;
        const shouldBlock = nextCount >= 2;

        await tx.customerTrust.upsert({
          where: { phone },
          create: {
            phone,
            noShowCount: 1,
            isBlocked: false,
            lastNoShowAt: now,
          },
          update: {
            noShowCount: nextCount,
            isBlocked: shouldBlock,
            lastNoShowAt: now,
          },
        });
      }

      await emitRealtimeEvent(
        order.restaurantId,
        "ORDER_UPDATED",
        { orderId, status: "CANCELLED", isNoShow: true },
        tx
      );
    });

    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");
    return {
      success: true,
      message: "Commande marquée comme Non Récupérée (No-Show).",
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de marquer le No-Show.",
    };
  }
}

export async function repeatTableOrder(
  restaurantId: string,
  tableId: string
): Promise<ActionResponse<{ orderId: string; addedCount: number }>> {
  try {
    await requireTenantAccess(restaurantId, "operate_pos");

    const lastOrder = await prisma.tableOrder.findFirst({
      where: {
        restaurantId,
        diningTableId: tableId,
        status: { not: "CANCELLED" },
        items: { some: {} },
      },
      include: {
        items: true,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!lastOrder || lastOrder.items.length === 0) {
      return {
        success: false,
        error: "Aucune commande précédente trouvée sur cette table.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();
      let targetOrder = await tx.tableOrder.findFirst({
        where: {
          restaurantId,
          diningTableId: tableId,
          status: {
            in: ["OPEN", "SUBMITTED", "IN_PREPARATION", "READY", "SERVED"],
          },
        },
      });

      const clonedItems = lastOrder.items.map((it) => ({
        menuItemId: it.menuItemId,
        variantId: it.variantId,
        variantName: it.variantName,
        modifiersJson: it.modifiersJson ?? undefined,
        station: it.station,
        quantity: it.quantity,
        unitPriceDZD: it.unitPriceDZD,
        totalPriceDZD: it.totalPriceDZD,
        status: "QUEUED" as const,
        notes: it.notes,
      }));

      const addedSubtotal = clonedItems.reduce(
        (sum, i) => sum + i.totalPriceDZD,
        0
      );

      if (targetOrder) {
        await tx.orderItem.createMany({
          data: clonedItems.map((ci) => ({ ...ci, orderId: targetOrder!.id })),
        });
        const nextSubtotal = targetOrder.subtotalDZD + addedSubtotal;
        const nextTotal = Math.max(
          0,
          nextSubtotal -
            targetOrder.discountDZD +
            targetOrder.taxAmountDZD +
            targetOrder.tipDZD
        );
        await tx.tableOrder.update({
          where: { id: targetOrder.id },
          data: {
            subtotalDZD: nextSubtotal,
            totalAmountDZD: nextTotal,
            status: "SUBMITTED",
            submittedAt: targetOrder.submittedAt ?? now,
          },
        });
      } else {
        targetOrder = await tx.tableOrder.create({
          data: {
            restaurantId,
            diningTableId: tableId,
            orderType: "DINE_IN",
            source: "POS_WAITER",
            status: "SUBMITTED",
            submittedAt: now,
            subtotalDZD: addedSubtotal,
            totalAmountDZD: addedSubtotal,
            items: { create: clonedItems },
          },
        });
      }

      await emitRealtimeEvent(
        restaurantId,
        "ORDER_UPDATED",
        { orderId: targetOrder.id, tableId },
        tx
      );

      return { orderId: targetOrder.id, addedCount: clonedItems.length };
    });

    revalidatePath("/pro/pos");
    revalidatePath("/pro/kds");

    return {
      success: true,
      data: result,
      message: `${result.addedCount} article(s) répété(s) et envoyé(s) en cuisine.`,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de répéter la commande.",
    };
  }
}

export async function verifyMemberPinAction(
  restaurantId: string,
  pin: string
): Promise<{
  success: boolean;
  member?: { id: string; name: string; role: string };
  error?: string;
}> {
  try {
    const ctx = await requireTenantAccess(restaurantId, "operate_pos");

    const rl = checkRateLimit(`pin:${ctx.userId}:${restaurantId}`, {
      limit: 5,
      windowMs: 300_000,
    });
    if (!rl.allowed) {
      return {
        success: false,
        error: "Trop de tentatives de code PIN. Veuillez patienter 5 minutes.",
      };
    }

    const cleanPin = pin.trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return { success: false, error: "Le code PIN doit contenir 4 chiffres." };
    }

    const membersWithPin = await prisma.restaurantMember.findMany({
      where: { restaurantId, pinCode: { not: null } },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    const pinPayload = `pin:${restaurantId}:${cleanPin}`;
    let matchedMember: (typeof membersWithPin)[number] | null = null;
    let needsHashUpgrade = false;

    for (const m of membersWithPin) {
      if (!m.pinCode) continue;
      if (/^[a-f0-9]{64}$/i.test(m.pinCode)) {
        if (verifyHmacSignature(pinPayload, m.pinCode)) {
          matchedMember = m;
          break;
        }
      } else if (m.pinCode === cleanPin) {
        // Compatibilité transitoire pour les anciens PINs en clair + migration automatique
        matchedMember = m;
        needsHashUpgrade = true;
        break;
      }
    }

    if (!matchedMember) {
      return { success: false, error: "Code PIN serveur incorrect." };
    }

    if (needsHashUpgrade) {
      await prisma.restaurantMember.update({
        where: { id: matchedMember.id },
        data: { pinCode: signHmacPayload(pinPayload) },
      });
    }

    return {
      success: true,
      member: {
        id: matchedMember.id,
        name:
          matchedMember.user.name ||
          matchedMember.user.email ||
          matchedMember.role,
        role: matchedMember.role,
      },
    };
  } catch {
    return { success: false, error: "Vérification PIN impossible." };
  }
}

export async function setMemberPinAction(
  restaurantId: string,
  memberId: string,
  pin: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireTenantAccess(restaurantId, "manage_staff");
    const cleanPin = pin.trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return { success: false, error: "Le code PIN doit contenir 4 chiffres." };
    }
    const hashedPin = signHmacPayload(`pin:${restaurantId}:${cleanPin}`);
    const updated = await prisma.restaurantMember.updateMany({
      where: { id: memberId, restaurantId },
      data: { pinCode: hashedPin },
    });
    if (updated.count === 0) {
      return { success: false, error: "Membre introuvable pour cet établissement." };
    }
    revalidatePath("/pro/team");
    return { success: true };
  } catch {
    return { success: false, error: "Impossible d'enregistrer le code PIN." };
  }
}
