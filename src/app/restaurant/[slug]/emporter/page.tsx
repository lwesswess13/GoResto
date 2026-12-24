import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { ShoppingBag, ChevronLeft, Clock } from "lucide-react";
import { getRestaurantOpenStatus } from "@/lib/restaurant-hours";
import { TakeawayOrderExperience } from "@/components/qr/TakeawayOrderExperience";
import { QrCategoryWithDishes } from "@/components/qr/QrOrderExperience";

export const dynamic = "force-dynamic";

interface TakeawayPageProps {
  params: Promise<{ slug: string }>;
}

export default async function RestaurantTakeawayPage({
  params,
}: TakeawayPageProps) {
  const { slug } = await params;

  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/restaurant/${slug}/emporter`)}`);
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, phone: true },
  });

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug },
    include: {
      hours: true,
      closures: true,
      menuCategories: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            where: { isAvailable: true },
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
      },
    },
  });

  if (!restaurant || restaurant.status !== "ACTIVE" || !restaurant.hasClickAndCollect) {
    notFound();
  }

  const openStatus = getRestaurantOpenStatus(
    restaurant.hours,
    restaurant.closures
  );
  if (!openStatus.isOpen) {
    return (
      <div className="min-h-screen bg-card text-foreground flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center space-y-5 shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-500/15 text-muted-foreground">
            <Clock className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black">{restaurant.name}</h1>
            <p className="text-sm font-semibold text-[#F59E0B]">
              Fermé actuellement — Commandes indisponibles
            </p>
            {openStatus.nextOpenLabel && (
              <p className="text-xs text-muted-foreground">
                Prochaine ouverture : {openStatus.nextOpenLabel}
              </p>
            )}
          </div>
          <Link
            href={`/restaurant/${restaurant.slug}`}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] px-5 py-3 text-xs font-extrabold text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Retour à la fiche du restaurant
          </Link>
        </div>
      </div>
    );
  }

  if (restaurant.isTakeawayPaused) {
    return (
      <div className="min-h-screen bg-card text-foreground flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center space-y-5 shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-500/15 text-muted-foreground">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black">{restaurant.name}</h1>
            <p className="text-sm font-semibold text-[#F59E0B]">
              À emporter indisponible pour le moment
            </p>
            <p className="text-xs text-muted-foreground">
              L&apos;établissement a temporairement mis en pause les commandes Click &amp; Collect en raison d&apos;une forte affluence.
            </p>
          </div>
          <Link
            href={`/restaurant/${restaurant.slug}`}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#D94E28] hover:bg-[#B83D1B] px-5 py-3 text-xs font-extrabold text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Retour à la fiche du restaurant
          </Link>
        </div>
      </div>
    );
  }

  const categories: QrCategoryWithDishes[] = restaurant.menuCategories
    .filter((cat) => cat.items.length > 0)
    .map((cat) => ({
      id: cat.id,
      nameFr: cat.nameFr,
      items: cat.items.map((item) => ({
        id: item.id,
        nameFr: item.nameFr,
        description: item.description,
        priceDZD: item.priceDZD,
        imageUrl: item.imageUrl,
        isAvailable: item.isAvailable,
        allergens: item.allergens,
        variants: item.variants.map((v) => ({
          id: v.id,
          name: v.name,
          priceDeltaDZD: v.priceDeltaDZD,
          isDefault: v.isDefault,
          isAvailable: v.isAvailable,
        })),
        modifierGroups: item.modifierGroups.map((link) => ({
          id: link.modifierGroup.id,
          name: link.modifierGroup.name,
          isRequired: link.modifierGroup.isRequired,
          minSelect: link.modifierGroup.minSelect,
          maxSelect: link.modifierGroup.maxSelect,
          options: link.modifierGroup.options.map((opt) => ({
            id: opt.id,
            name: opt.name,
            priceDeltaDZD: opt.priceDeltaDZD,
            isAvailable: opt.isAvailable,
          })),
        })),
      })),
    }));

  return (
    <TakeawayOrderExperience
      restaurantId={restaurant.id}
      restaurantSlug={restaurant.slug}
      restaurantName={restaurant.name}
      restaurantAddress={restaurant.address}
      defaultPrepTimeMinutes={restaurant.defaultPrepTimeMinutes}
      accountName={user?.name ?? ""}
      accountPhone={user?.phone ?? ""}
      categories={categories}
    />
  );
}
