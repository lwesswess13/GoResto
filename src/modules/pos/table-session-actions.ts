"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { emitRealtimeEvent } from "@/lib/realtime";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { OrderItemInputSchema } from "./schemas";
import { computeOrderTotals } from "./calculations";
import { loadPricingContext, priceOrderLine } from "./pricing";
import { Prisma } from "@prisma/client";

const SeatCustomerSchema = z.object({
  restaurantId: z.string().uuid(),
  tableId: z.string().uuid(),
  customerId: z.string().uuid(),
});

const TableActionSchema = z.object({
  restaurantId: z.string().uuid(),
  tableId: z.string().uuid(),
  note: z.string().max(250).optional(),
});

const SubmitTableMenuOrderSchema = z.object({
  restaurantId: z.string().uuid(),
  tableId: z.string().uuid(),
  note: z.string().max(400).optional(),
  items: z.array(OrderItemInputSchema).min(1),
});

export async function seatCustomerAction(
  rawInput: z.infer<typeof SeatCustomerSchema>
) {
  try {
    const parsed = SeatCustomerSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres d'installation invalides.",
      };
    }

    const { restaurantId, tableId, customerId } = parsed.data;
    await requireTenantAccess(restaurantId, "manage_tables");

    const session = await prisma.$transaction(async (tx) => {
      const table = await tx.diningTable.findUnique({
        where: { id: tableId },
      });
      if (!table || table.restaurantId !== restaurantId) {
        throw new Error("Table introuvable pour cet établissement.");
      }

      await tx.diningTable.update({
        where: { id: tableId },
        data: { liveStatus: "OCCUPIED" },
      });

      // Clôturer toute ancienne session orpheline sur cette table
      await tx.tableSession.updateMany({
        where: {
          tableId,
          status: "ACTIVE",
        },
        data: {
          status: "COMPLETED",
          endedAt: new Date(),
        },
      });

      const createdSession = await tx.tableSession.create({
        data: {
          restaurantId,
          tableId,
          customerId,
          status: "ACTIVE",
        },
      });

      await emitRealtimeEvent(
        restaurantId,
        "TABLE_SESSION_ACTIVATED",
        {
          sessionId: createdSession.id,
          restaurantId,
          tableId,
          customerId,
          status: "ACTIVE",
        },
        tx
      );

      await emitRealtimeEvent(
        restaurantId,
        "TABLE_STATUS_CHANGED",
        { tableId, liveStatus: "OCCUPIED" },
        tx
      );

      return createdSession;
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    return { success: true, data: session };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'asseoir le client à cette table.",
    };
  }
}

export async function callWaiterAction(
  rawInput: z.infer<typeof TableActionSchema>
) {
  try {
    const parsed = TableActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Requête invalide." };
    }

    const { restaurantId, tableId, note } = parsed.data;
    const table = await prisma.diningTable.findUnique({
      where: { id: tableId },
      select: { name: true, restaurantId: true },
    });

    if (!table || table.restaurantId !== restaurantId) {
      return { success: false, error: "Table introuvable." };
    }

    await emitRealtimeEvent(restaurantId, "WAITER_CALLED", {
      tableId,
      tableName: table.name,
      note: note ?? "Demande d'assistance client",
    });

    return {
      success: true,
      message: `Un serveur a été averti pour la table ${table.name}.`,
    };
  } catch {
    return { success: false, error: "Impossible d'appeler un serveur." };
  }
}

export async function requestBillAction(
  rawInput: z.infer<typeof TableActionSchema>
) {
  try {
    const parsed = TableActionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Requête invalide." };
    }

    const { restaurantId, tableId } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const activeOrder = await tx.tableOrder.findFirst({
        where: {
          restaurantId,
          diningTableId: tableId,
          status: {
            in: ["OPEN", "SUBMITTED", "IN_PREPARATION", "READY", "SERVED"],
          },
        },
      });

      if (activeOrder) {
        await tx.tableOrder.update({
          where: { id: activeOrder.id },
          data: { status: "BILLED", billedAt: new Date() },
        });
      }

      await emitRealtimeEvent(
        restaurantId,
        "BILL_REQUESTED",
        {
          tableId,
          orderId: activeOrder?.id ?? null,
        },
        tx
      );
    });

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    return {
      success: true,
      message: "Votre demande d'addition a été transmise à la caisse.",
    };
  } catch {
    return {
      success: false,
      error: "Impossible de demander l'addition pour le moment.",
    };
  }
}

export async function submitTableOrderFromMenuAction(
  rawInput: z.infer<typeof SubmitTableMenuOrderSchema>
) {
  try {
    const parsed = SubmitTableMenuOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Panier invalide.",
      };
    }

    const { restaurantId, tableId, items, note } = parsed.data;

    const orderResult = await prisma.$transaction(async (tx) => {
      const table = await tx.diningTable.findUnique({
        where: { id: tableId },
      });
      if (!table || table.restaurantId !== restaurantId) {
        throw new Error("Table introuvable.");
      }

      const [activeSession, seatedReservation] = await Promise.all([
        tx.tableSession.findFirst({
          where: { tableId, status: "ACTIVE" },
          select: { id: true },
        }),
        tx.reservation.findFirst({
          where: {
            restaurantId,
            status: "SEATED",
            OR: [{ tableId }, { assignedTables: { some: { tableId } } }],
          },
          select: { id: true },
        }),
      ]);

      const isTableSeated =
        table.liveStatus === "OCCUPIED" ||
        Boolean(activeSession) ||
        Boolean(seatedReservation);

      if (!isTableSeated) {
        throw new Error(
          "Votre table n'est pas encore marquée comme « à table » par le restaurateur."
        );
      }

      let order = await tx.tableOrder.findFirst({
        where: {
          restaurantId,
          diningTableId: tableId,
          status: {
            in: ["DRAFT", "OPEN", "SUBMITTED", "IN_PREPARATION", "READY", "SERVED"],
          },
        },
      });

      if (!order) {
        order = await tx.tableOrder.create({
          data: {
            restaurantId,
            diningTableId: tableId,
            orderType: "DINE_IN",
            source: "QR_GUEST",
            status: "SUBMITTED",
            note: note?.trim() || null,
            submittedAt: new Date(),
          },
        });
      }

      const pricingCtx = await loadPricingContext(
        tx,
        restaurantId,
        items.map((i) => i.menuItemId)
      );

      for (const item of items) {
        const { dbItem, variant, modifiers, unitPriceDZD } = priceOrderLine(
          pricingCtx,
          item
        );

        await tx.orderItem.create({
          data: {
            orderId: order.id,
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
        where: { orderId: order.id },
      });
      const linesTotalDZD = allItems.reduce(
        (sum, i) => sum + i.unitPriceDZD * i.quantity,
        0
      );
      const totals = computeOrderTotals({
        linesTotalDZD,
        discountDZD: order.discountDZD,
        taxRateBps: order.taxRateBps,
        tipDZD: order.tipDZD,
      });

      const updatedOrder = await tx.tableOrder.update({
        where: { id: order.id },
        data: {
          subtotalDZD: totals.subtotalDZD,
          totalAmountDZD: totals.totalAmountDZD,
          status: "IN_PREPARATION",
          submittedAt: order.submittedAt ?? new Date(),
        },
      });

      await emitRealtimeEvent(
        restaurantId,
        "ORDER_SUBMITTED",
        {
          orderId: updatedOrder.id,
          tableId,
          totalAmountDZD: updatedOrder.totalAmountDZD,
          source: "TABLE_MENU",
        },
        tx
      );

      return updatedOrder;
    });

    revalidatePath("/pro");
    revalidatePath("/pro/kds");
    revalidatePath("/pro/pos");
    return {
      success: true,
      data: { orderId: orderResult.id, totalAmountDZD: orderResult.totalAmountDZD },
      message: "Commande transmise directement en cuisine !",
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'envoyer la commande.",
    };
  }
}

const TableBillSchema = z.object({
  restaurantId: z.string().uuid(),
  tableId: z.string().uuid(),
});

/**
 * Addition en cours d'une table (lecture seule) pour le partage d'addition
 * côté client. N'expose que les plats et montants, aucune donnée personnelle.
 */
export async function getTableBillAction(
  rawInput: z.infer<typeof TableBillSchema>
) {
  const parsed = TableBillSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false as const, error: "Requête invalide." };
  }
  const { restaurantId, tableId } = parsed.data;

  const order = await prisma.tableOrder.findFirst({
    where: {
      restaurantId,
      diningTableId: tableId,
      status: {
        in: ["OPEN", "SUBMITTED", "IN_PREPARATION", "READY", "SERVED", "BILL_PRINTED", "BILLED"],
      },
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: { menuItem: { select: { nameFr: true, nameAr: true } } },
        orderBy: { createdAt: "asc" },
      },
      payments: { where: { status: "COMPLETED" }, select: { amountDZD: true } },
    },
  });

  if (!order) {
    return { success: true as const, data: null };
  }

  const paidDZD = order.payments.reduce((s, p) => s + p.amountDZD, 0);

  return {
    success: true as const,
    data: {
      orderId: order.id,
      totalAmountDZD: order.totalAmountDZD,
      paidDZD,
      remainingDZD: Math.max(0, order.totalAmountDZD - paidDZD),
      lines: order.items.map((i) => ({
        id: i.id,
        nameFr: i.menuItem.nameFr,
        nameAr: i.menuItem.nameAr,
        variantName: i.variantName,
        quantity: i.quantity,
        totalPriceDZD: i.totalPriceDZD || i.unitPriceDZD * i.quantity,
      })),
    },
  };
}
