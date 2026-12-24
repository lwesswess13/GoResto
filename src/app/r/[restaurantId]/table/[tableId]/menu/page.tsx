import React from "react";
import { notFound } from "next/navigation";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { TableMenuClient } from "@/components/shared/TableMenuClient";
import { PosCategoryDTO } from "@/components/pro/PosTerminalClient";

export const dynamic = "force-dynamic";

interface TableMenuPageProps {
  params: Promise<{
    restaurantId: string;
    tableId: string;
  }>;
}

export default async function TableMenuPage({ params }: TableMenuPageProps) {
  const { restaurantId, tableId } = await params;

  const [restaurant, table, categories] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true, name: true },
    }),
    prisma.diningTable.findUnique({
      where: { id: tableId },
      select: { id: true, name: true, restaurantId: true, qrToken: true },
    }),
    prisma.menuCategory.findMany({
      where: { restaurantId },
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
  ]);

  if (!restaurant || !table || table.restaurantId !== restaurant.id) {
    notFound();
  }

  let qrToken = table.qrToken;
  if (!qrToken) {
    qrToken = crypto.randomBytes(6).toString("base64url");
    await prisma.diningTable.update({
      where: { id: table.id },
      data: { qrToken },
    });
  }

  const categoryDTOs: PosCategoryDTO[] = categories.map((cat) => ({
    id: cat.id,
    nameFr: cat.nameFr,
    nameAr: cat.nameAr,
    items: cat.items.map((item) => ({
      id: item.id,
      nameFr: item.nameFr,
      nameAr: item.nameAr,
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

  return (
    <TableMenuClient
      restaurantName={restaurant.name}
      tableName={table.name}
      qrToken={qrToken}
      categories={categoryDTOs}
    />
  );
}
