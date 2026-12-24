import { Prisma } from "@prisma/client";
import { computeOrderLineUnitPriceDZD } from "./calculations";
import type { OrderItemInput, SelectedModifier } from "./schemas";

/**
 * Tarification serveur des lignes de commande pour les canaux publics
 * (menu QR à table, borne kiosque) : les prix des variantes et suppléments
 * sont relus en base, jamais pris depuis le navigateur.
 */

export async function loadPricingContext(
  tx: Prisma.TransactionClient,
  restaurantId: string,
  menuItemIds: string[]
) {
  const items = await tx.menuItem.findMany({
    where: {
      id: { in: Array.from(new Set(menuItemIds)) },
      category: { restaurantId },
    },
    include: {
      variants: true,
      modifierGroups: {
        include: { modifierGroup: { include: { options: true } } },
      },
    },
  });
  return new Map(items.map((m) => [m.id, m]));
}

export type PricingContext = Awaited<ReturnType<typeof loadPricingContext>>;

export function priceOrderLine(ctx: PricingContext, item: OrderItemInput) {
  const dbItem = ctx.get(item.menuItemId);
  if (!dbItem || !dbItem.isAvailable) {
    throw new Error(
      `Le plat "${dbItem?.nameFr ?? "sélectionné"}" n'est plus disponible.`
    );
  }

  const variant = item.variantId
    ? dbItem.variants.find((v) => v.id === item.variantId && v.isAvailable)
    : undefined;
  if (item.variantId && !variant) {
    throw new Error(`Variante indisponible pour "${dbItem.nameFr}".`);
  }

  const allowedOptions = new Map(
    dbItem.modifierGroups.flatMap((g) =>
      g.modifierGroup.options
        .filter((o) => o.isAvailable)
        .map((o) => [o.id, o] as const)
    )
  );

  const modifiers: Array<{ optionId: string; name: string; priceDeltaDZD: number }> = (
    item.modifiers ?? []
  ).map((m) => {
    const opt = allowedOptions.get(m.optionId);
    if (!opt) {
      throw new Error(`Supplément invalide pour "${dbItem.nameFr}".`);
    }
    return { optionId: opt.id, name: opt.name, priceDeltaDZD: opt.priceDeltaDZD };
  });

  const unitPriceDZD = computeOrderLineUnitPriceDZD(
    dbItem.priceDZD,
    variant?.priceDeltaDZD ?? 0,
    modifiers.reduce((s, m) => s + m.priceDeltaDZD, 0)
  );

  return { dbItem, variant, modifiers, unitPriceDZD };
}
