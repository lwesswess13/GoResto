import React from "react";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  PosActiveOrderDTO,
  PosCategoryDTO,
  PosTableDTO,
  PosTerminalClient,
} from "@/components/pro/PosTerminalClient";

export const dynamic = "force-dynamic";

export default async function ProPosTerminalPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/pos");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership) {
    redirect("/pro");
  }

  const [categories, tables, activeOrders] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId: membership.restaurantId },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          orderBy: { nameFr: "asc" },
          include: {
            variants: { where: { isAvailable: true } },
            modifierGroups: {
              include: {
                modifierGroup: {
                  include: {
                    options: { where: { isAvailable: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.diningTable.findMany({
      where: { restaurantId: membership.restaurantId, isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.tableOrder.findMany({
      where: {
        restaurantId: membership.restaurantId,
        status: {
          in: [
            "OPEN",
            "SUBMITTED",
            "IN_PREPARATION",
            "READY",
            "READY_FOR_PICKUP",
            "SERVED",
          ],
        },
      },
      include: {
        diningTable: { select: { name: true } },
        items: {
          include: { menuItem: { select: { nameFr: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const categoryDTOs: PosCategoryDTO[] = categories.map((cat) => ({
    id: cat.id,
    nameFr: cat.nameFr,
    items: cat.items.map((item) => ({
      id: item.id,
      nameFr: item.nameFr,
      priceDZD: item.priceDZD,
      isAvailable: item.isAvailable,
      allergens: item.allergens,
      variants: item.variants.map((v) => ({
        id: v.id,
        name: v.name,
        priceDeltaDZD: v.priceDeltaDZD,
        isDefault: v.isDefault,
      })),
      modifierGroups: item.modifierGroups.map((mg) => ({
        id: mg.modifierGroup.id,
        name: mg.modifierGroup.name,
        isRequired: mg.modifierGroup.isRequired,
        maxSelect: mg.modifierGroup.maxSelect,
        options: mg.modifierGroup.options.map((opt) => ({
          id: opt.id,
          name: opt.name,
          priceDeltaDZD: opt.priceDeltaDZD,
        })),
      })),
    })),
  }));

  const tableDTOs: PosTableDTO[] = tables.map((t) => ({
    id: t.id,
    name: t.name,
    maxCovers: t.maxCovers,
    liveStatus: t.liveStatus,
  }));

  const activeOrderDTOs: PosActiveOrderDTO[] = activeOrders.map((o) => ({
    id: o.id,
    orderType: o.orderType,
    status: o.status,
    tableName: o.diningTable?.name ?? null,
    customerName: o.customerName ?? null,
    customerPhone: o.customerPhone ?? null,
    pickupCode: o.pickupCode ?? null,
    pickupTime: o.pickupTime ? o.pickupTime.toISOString() : null,
    totalAmountDZD: o.totalAmountDZD,
    createdAt: o.createdAt.toISOString(),
    itemsSummary: o.items
      .map((i) => `${i.quantity}x ${i.menuItem.nameFr}`)
      .join(", "),
  }));

  return (
    <PosTerminalClient
      restaurantId={membership.restaurantId}
      restaurantName={membership.restaurant.name}
      hasClickAndCollect={membership.restaurant.hasClickAndCollect}
      initialIsTakeawayPaused={membership.restaurant.isTakeawayPaused}
      requirePaymentType={membership.restaurant.requirePaymentType}
      categories={categoryDTOs}
      tables={tableDTOs}
      initialActiveOrders={activeOrderDTOs}
    />
  );
}
