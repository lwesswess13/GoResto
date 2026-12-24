import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { EmbedBookingWidget } from "@/components/embed/EmbedBookingWidget";

interface EmbedPageProps {
  params: Promise<{ restaurantSlug: string }>;
}

export default async function EmbedRestaurantBookingPage({ params }: EmbedPageProps) {
  const { restaurantSlug } = await params;

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: restaurantSlug },
    include: {
      commune: { include: { wilaya: true } },
      promoSlots: {
        where: { isActive: true },
        orderBy: [{ discountPercent: "desc" }, { startTime: "asc" }],
      },
    },
  });

  if (!restaurant || restaurant.status !== "ACTIVE") {
    notFound();
  }

  const formattedAddress = restaurant.address
    .toLowerCase()
    .includes(restaurant.commune.nameFr.toLowerCase())
    ? restaurant.address
    : `${restaurant.address}, ${restaurant.commune.nameFr}`;

  return (
    <div className="min-h-screen bg-background px-3 py-4 sm:py-8 flex items-start justify-center">
      <div className="w-full max-w-md">
        <EmbedBookingWidget
          restaurantId={restaurant.id}
          restaurantName={restaurant.name}
          address={formattedAddress}
          promoSlots={restaurant.promoSlots.map((p) => ({
            id: p.id,
            dayOfWeek: p.dayOfWeek,
            startTime: p.startTime,
            endTime: p.endTime,
            discountPercent: p.discountPercent,
            maxCovers: p.maxCovers,
            currentCovers: p.currentCovers,
            label: p.label,
          }))}
        />
      </div>
    </div>
  );
}
