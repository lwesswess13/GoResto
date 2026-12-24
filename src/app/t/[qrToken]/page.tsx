import prisma from "@/lib/prisma";
import { QrOrderExperience } from "@/components/qr/QrOrderExperience";
import { QrTableFallback } from "@/components/qr/QrTableFallback";

export const dynamic = "force-dynamic";

interface QrTablePageProps {
  params: Promise<{ qrToken: string }>;
}

export default async function QrTableOrderPage({ params }: QrTablePageProps) {
  const { qrToken } = await params;

  const table = await prisma.diningTable.findUnique({
    where: { qrToken },
    include: {
      restaurant: {
        include: {
          menuCategories: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { priceDZD: "asc" },
                include: {
                  variants: true,
                  modifierGroups: {
                    include: {
                      modifierGroup: {
                        include: { options: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!table || !table.isActive || table.restaurant.status !== "ACTIVE") {
    return <QrTableFallback />;
  }

  // Zéro login obligatoire : récupérer ou créer automatiquement une TableSession ACTIVE
  const existingSession = await prisma.tableSession.findFirst({
    where: { tableId: table.id, status: "ACTIVE" },
    orderBy: { startedAt: "desc" },
  });

  if (!existingSession) {
    await prisma.$transaction([
      prisma.tableSession.create({
        data: {
          restaurantId: table.restaurantId,
          tableId: table.id,
          status: "ACTIVE",
        },
      }),
      ...(table.liveStatus === "FREE"
        ? [
            prisma.diningTable.update({
              where: { id: table.id },
              data: { liveStatus: "OCCUPIED" },
            }),
          ]
        : []),
    ]);
  }

  return (
    <QrOrderExperience
      qrToken={qrToken}
      restaurantId={table.restaurantId}
      restaurantName={table.restaurant.name}
      tableName={table.name}
      requiresPin={Boolean(table.activeSessionPin)}
      categories={table.restaurant.menuCategories.map((cat) => ({
        id: cat.id,
        nameFr: cat.nameFr,
        items: cat.items.map((item) => ({
          id: item.id,
          nameFr: item.nameFr,
          description: item.description,
          priceDZD: item.priceDZD,
          imageUrl: item.imageUrl,
          isAvailable: item.isAvailable,
          variants: item.variants,
          modifierGroups: item.modifierGroups.map((mg) => ({
            id: mg.modifierGroup.id,
            name: mg.modifierGroup.name,
            minSelect: mg.modifierGroup.minSelect,
            maxSelect: mg.modifierGroup.maxSelect,
            isRequired: mg.modifierGroup.isRequired,
            options: mg.modifierGroup.options,
          })),
        })),
      }))}
    />
  );
}
