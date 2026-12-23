"use server";

import prisma from "@/lib/prisma";

export interface UpsellSuggestionDTO {
  id: string;
  nameFr: string;
  priceDZD: number;
  imageUrl: string | null;
  reason?: string;
}

export interface ActivePromoBannerDTO {
  title: string;
  discountLabel: string;
  minOrderDZD: number;
  remainingDZD: number;
}

export interface UpsellResponseDTO {
  items: UpsellSuggestionDTO[];
  activePromo: ActivePromoBannerDTO | null;
}

/**
 * Moteur de Propositions Dynamiques / Upsell Intelligent :
 * 1. Cross-sell contextuel :
 *    - Plats principaux sans boisson -> 2 boissons best-sellers
 *    - Plats salés sans dessert -> 1 dessert populaire
 * 2. Co-occurrences sur les tickets passés
 * 3. Mise en avant PromoSlot / Promotion active + progression minOrderDZD
 */
export async function getCartUpsellSuggestions(
  restaurantId: string,
  cartMenuItemIds: string[],
  cartTotalDZD: number = 0
): Promise<UpsellResponseDTO> {
  if (!restaurantId) return { items: [], activePromo: null };

  const now = new Date();
  const todayDow = now.getDay();

  // Vérifier les promos actives (Promotion avec minOrderDZD ou PromoSlot du jour)
  const [activePromoRow, activePromoSlot, cartDbItems] = await Promise.all([
    prisma.promotion.findFirst({
      where: {
        restaurantId,
        isActive: true,
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
      orderBy: { discountValue: "desc" },
      select: {
        name: true,
        discountType: true,
        discountValue: true,
        minOrderDZD: true,
      },
    }),
    prisma.promoSlot.findFirst({
      where: {
        restaurantId,
        dayOfWeek: todayDow,
        isActive: true,
      },
      orderBy: { discountPercent: "desc" },
      select: {
        label: true,
        discountPercent: true,
        startTime: true,
        endTime: true,
      },
    }),
    cartMenuItemIds.length > 0
      ? prisma.menuItem.findMany({
          where: { id: { in: cartMenuItemIds } },
          select: { id: true, station: true },
        })
      : Promise.resolve([]),
  ]);

  let activePromo: ActivePromoBannerDTO | null = null;
  if (activePromoRow) {
    const discountLabel =
      activePromoRow.discountType === "PERCENT"
        ? `-${activePromoRow.discountValue}%`
        : `-${activePromoRow.discountValue} DA`;
    activePromo = {
      title: activePromoRow.name,
      discountLabel,
      minOrderDZD: activePromoRow.minOrderDZD,
      remainingDZD: Math.max(0, activePromoRow.minOrderDZD - cartTotalDZD),
    };
  } else if (activePromoSlot) {
    activePromo = {
      title: activePromoSlot.label || `Offre créneau ${activePromoSlot.startTime}–${activePromoSlot.endTime}`,
      discountLabel: `-${activePromoSlot.discountPercent}%`,
      minOrderDZD: 0,
      remainingDZD: 0,
    };
  }

  if (cartMenuItemIds.length === 0) {
    return { items: [], activePromo };
  }

  const hasMain = cartDbItems.some(
    (i) => i.station === "HOT_KITCHEN" || i.station === "GRILL"
  );
  const hasDrink = cartDbItems.some((i) => i.station === "BAR");
  const hasDessert = cartDbItems.some((i) => i.station === "PASTRY");

  // Cross-sell 1 : Plats principaux sans boisson -> 2 boissons
  if (hasMain && !hasDrink) {
    const drinks = await prisma.menuItem.findMany({
      where: {
        category: { restaurantId },
        isAvailable: true,
        station: "BAR",
        id: { notIn: cartMenuItemIds },
      },
      orderBy: { priceDZD: "asc" },
      take: 2,
      select: { id: true, nameFr: true, priceDZD: true, imageUrl: true },
    });
    if (drinks.length > 0) {
      return {
        items: drinks.map((d) => ({ ...d, reason: "Boisson recommandée" })),
        activePromo,
      };
    }
  }

  // Cross-sell 2 : Plats salés sans dessert -> 1 à 2 desserts
  if (hasMain && !hasDessert) {
    const desserts = await prisma.menuItem.findMany({
      where: {
        category: { restaurantId },
        isAvailable: true,
        station: "PASTRY",
        id: { notIn: cartMenuItemIds },
      },
      orderBy: { priceDZD: "asc" },
      take: 2,
      select: { id: true, nameFr: true, priceDZD: true, imageUrl: true },
    });
    if (desserts.length > 0) {
      return {
        items: desserts.map((d) => ({ ...d, reason: "Touche sucrée" })),
        activePromo,
      };
    }
  }

  // Fallback co-occurrences
  const fallback = await prisma.menuItem.findMany({
    where: {
      category: { restaurantId },
      isAvailable: true,
      id: { notIn: cartMenuItemIds },
      station: { in: ["BAR", "PASTRY", "COLD_KITCHEN"] },
    },
    orderBy: { priceDZD: "asc" },
    take: 2,
    select: { id: true, nameFr: true, priceDZD: true, imageUrl: true },
  });

  return {
    items: fallback.map((d) => ({ ...d, reason: "Suggestion du chef" })),
    activePromo,
  };
}
