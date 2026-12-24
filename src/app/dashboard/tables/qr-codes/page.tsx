import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { QrCodesManagerClient } from "@/components/pro/QrCodesManagerClient";

export default async function DashboardTableQrCodesPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard/tables/qr-codes");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          diningAreas: true,
          tables: {
            where: { isActive: true },
            orderBy: { name: "asc" },
          },
        },
      },
    },
  });

  if (!membership?.restaurant) {
    redirect("/devenir-partenaire");
  }

  const restaurant = membership.restaurant;
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://goresto.dz";

  return (
    <div className="min-h-screen bg-background px-4 py-6 sm:px-6 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-6xl">
        <QrCodesManagerClient
          restaurantId={restaurant.id}
          restaurantName={restaurant.name}
          baseUrl={baseUrl}
          initialTables={restaurant.tables.map((t) => ({
            id: t.id,
            name: t.name,
            qrToken: t.qrToken,
            activeSessionPin: t.activeSessionPin,
            areaName:
              restaurant.diningAreas.find((a) => a.id === t.areaId)?.name ||
              "Salle",
          }))}
        />
      </div>
    </div>
  );
}
