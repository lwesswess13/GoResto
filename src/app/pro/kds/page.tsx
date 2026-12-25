import React from "react";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  KdsBoardClient,
  KdsModifierDTO,
  KdsOrderTicketDTO,
} from "@/components/pro/KdsBoardClient";

export const dynamic = "force-dynamic";

export default async function KitchenDisplaySystemPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/kds");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership) {
    redirect("/pro");
  }

  const activeOrders = await prisma.tableOrder.findMany({
    take: 100,
    where: {
      restaurantId: membership.restaurantId,
      status: {
        in: ["OPEN", "SUBMITTED", "IN_PREPARATION", "READY", "READY_FOR_PICKUP"],
      },
      items: {
        some: {
          status: { in: ["QUEUED", "COOKING", "READY"] },
        },
      },
    },
    include: {
      diningTable: true,
      items: {
        where: {
          status: { in: ["QUEUED", "COOKING", "READY"] },
        },
        include: {
          menuItem: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const initialTickets: KdsOrderTicketDTO[] = activeOrders.map((order) => ({
    id: order.id,
    orderType: order.orderType,
    orderStatus: order.status,
    tableName: order.diningTable?.name ?? null,
    customerName: order.customerName ?? null,
    pickupCode: order.pickupCode ?? null,
    pickupTime: order.pickupTime ? order.pickupTime.toISOString() : null,
    submittedAt: (order.submittedAt ?? order.createdAt).toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      menuItemName: item.menuItem.nameFr,
      variantName: item.variantName,
      modifiers: Array.isArray(item.modifiersJson)
        ? (item.modifiersJson as unknown as KdsModifierDTO[])
        : [],
      quantity: item.quantity,
      status: item.status,
      station: item.station,
      notes: item.notes,
      createdAt: item.createdAt.toISOString(),
    })),
  }));

  return (
    <KdsBoardClient
      restaurantId={membership.restaurantId}
      restaurantName={membership.restaurant.name}
      hasClickAndCollect={membership.restaurant.hasClickAndCollect}
      initialIsTakeawayPaused={membership.restaurant.isTakeawayPaused}
      requirePaymentType={membership.restaurant.requirePaymentType}
      kdsWarnMinutes={membership.restaurant.kdsWarnMinutes}
      kdsUrgentMinutes={membership.restaurant.kdsUrgentMinutes}
      initialTickets={initialTickets}
    />
  );
}
