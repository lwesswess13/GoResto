import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { ProMenuStudioClient } from "@/components/pro/ProMenuStudioClient";

export default async function ProMenuPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pro/menu");

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          menuCategories: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
    },
  });

  if (!membership) {
    return (
      <div className="p-8 text-center bg-[var(--card)] border border-[var(--border)] rounded-2xl">
        <AlertCircle className="h-8 w-8 text-[#D94E28] mx-auto mb-2" />
        <p className="text-sm">Aucun établissement rattaché.</p>
      </div>
    );
  }

  const { restaurant } = membership;

  return (
    <ProMenuStudioClient
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      categories={restaurant.menuCategories.map((cat) => ({
        id: cat.id,
        nameFr: cat.nameFr,
        nameAr: cat.nameAr,
        sortOrder: cat.sortOrder,
        items: cat.items.map((item) => ({
          id: item.id,
          categoryId: item.categoryId,
          nameFr: item.nameFr,
          nameAr: item.nameAr,
          description: item.description,
          priceDZD: item.priceDZD,
          imageUrl: item.imageUrl,
          isAvailable: item.isAvailable,
          station: item.station,
        })),
      }))}
    />
  );
}
