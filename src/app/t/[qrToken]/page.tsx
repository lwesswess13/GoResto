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

  // Vérifier que le restaurateur a bien installé la table ("à table")
  const [existingSession, seatedReservation] = await Promise.all([
    prisma.tableSession.findFirst({
      where: { tableId: table.id, status: "ACTIVE" },
      orderBy: { startedAt: "desc" },
      select: { id: true },
    }),
    prisma.reservation.findFirst({
      where: {
        restaurantId: table.restaurantId,
        status: "SEATED",
        OR: [
          { tableId: table.id },
          { assignedTables: { some: { tableId: table.id } } },
        ],
      },
      select: { id: true },
    }),
  ]);

  const isTableSeated =
    table.liveStatus === "OCCUPIED" ||
    Boolean(existingSession) ||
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
            La commande directe sur la carte de{" "}
            <strong>{table.restaurant.name}</strong> ({table.name}) sera
            débloquée dès que le restaurateur vous aura mis comme{" "}
            <strong>« à table »</strong>.
          </p>
        </div>
      </main>
    );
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
