import React from "react";
import { notFound } from "next/navigation";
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

  const [restaurant, table, activeSession, seatedReservation, categories] =
    await Promise.all([
      prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { id: true, name: true },
      }),
      prisma.diningTable.findUnique({
        where: { id: tableId },
        select: {
          id: true,
          name: true,
          restaurantId: true,
          liveStatus: true,
        },
      }),
      prisma.tableSession.findFirst({
        where: { tableId, status: "ACTIVE" },
        select: { id: true },
      }),
      prisma.reservation.findFirst({
        where: {
          restaurantId,
          status: "SEATED",
          OR: [
            { tableId },
            { assignedTables: { some: { tableId } } },
          ],
        },
        select: { id: true },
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

  const isTableSeated =
    table.liveStatus === "OCCUPIED" ||
    Boolean(activeSession) ||
    Boolean(seatedReservation);

  if (!isTableSeated) {
    return (
      <main className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-amber-500/30 bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-[#D94E28] font-bold text-xl">
            ⏳
          </div>
          <h1 className="text-xl font-extrabold text-[#1C1917]">
            Table non encore installée
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            La commande sur la carte de <strong>{restaurant.name}</strong> (
            {table.name}) sera débloquée dès que le restaurateur vous aura mis
            comme <strong>« à table »</strong>.
          </p>
        </div>
      </main>
    );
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
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      tableId={table.id}
      tableName={table.name}
      categories={categoryDTOs}
    />
  );
}
