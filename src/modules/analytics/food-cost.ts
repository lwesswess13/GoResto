/**
 * Food Cost & Menu Engineering (matrice Kasavana-Smith : Star / Plowhorse / Puzzle / Dog).
 * Fonctions pures : aucune dépendance base de données.
 */

export type MenuEngineeringClass = "STAR" | "PLOWHORSE" | "PUZZLE" | "DOG";

export interface RecipeLine {
  quantityRequired: number;
  costPerUnitDZD: number;
}

export interface DishInput {
  id: string;
  name: string;
  priceDZD: number;
  recipe: RecipeLine[];
  soldQuantity: number;
}

export interface DishAnalysis {
  id: string;
  name: string;
  priceDZD: number;
  costDZD: number;
  marginDZD: number;
  foodCostPercent: number;
  marginPercent: number;
  soldQuantity: number;
  totalMarginDZD: number;
  hasRecipe: boolean;
  classification: MenuEngineeringClass | null;
}

export function computeDishCostDZD(recipe: RecipeLine[]): number {
  return Math.round(
    recipe.reduce(
      (sum, r) => sum + Math.max(0, r.quantityRequired) * Math.max(0, r.costPerUnitDZD),
      0
    )
  );
}

export function analyzeMenu(dishes: DishInput[]): {
  dishes: DishAnalysis[];
  avgMarginDZD: number;
  popularityThreshold: number;
  totalRevenueDZD: number;
  totalCostDZD: number;
  globalFoodCostPercent: number;
} {
  const base = dishes.map((d) => {
    const costDZD = computeDishCostDZD(d.recipe);
    const price = Math.max(0, d.priceDZD);
    const marginDZD = price - costDZD;
    return {
      id: d.id,
      name: d.name,
      priceDZD: price,
      costDZD,
      marginDZD,
      foodCostPercent: price > 0 ? Math.round((costDZD / price) * 1000) / 10 : 0,
      marginPercent: price > 0 ? Math.round((marginDZD / price) * 1000) / 10 : 0,
      soldQuantity: Math.max(0, d.soldQuantity),
      totalMarginDZD: marginDZD * Math.max(0, d.soldQuantity),
      hasRecipe: d.recipe.length > 0,
      classification: null as MenuEngineeringClass | null,
    };
  });

  const analyzable = base.filter((d) => d.hasRecipe);
  const totalSold = analyzable.reduce((s, d) => s + d.soldQuantity, 0);
  const totalMargin = analyzable.reduce((s, d) => s + d.totalMarginDZD, 0);
  const avgMarginDZD = totalSold > 0 ? totalMargin / totalSold : 0;
  // Seuil de popularité classique : 70 % de la part moyenne (1/n)
  const popularityThreshold =
    analyzable.length > 0 ? (totalSold / analyzable.length) * 0.7 : 0;

  for (const d of analyzable) {
    const popular = d.soldQuantity >= popularityThreshold && d.soldQuantity > 0;
    const profitable = d.marginDZD >= avgMarginDZD;
    d.classification = popular
      ? profitable
        ? "STAR"
        : "PLOWHORSE"
      : profitable
      ? "PUZZLE"
      : "DOG";
  }

  const totalRevenueDZD = analyzable.reduce((s, d) => s + d.priceDZD * d.soldQuantity, 0);
  const totalCostDZD = analyzable.reduce((s, d) => s + d.costDZD * d.soldQuantity, 0);

  return {
    dishes: base.sort((a, b) => b.totalMarginDZD - a.totalMarginDZD),
    avgMarginDZD: Math.round(avgMarginDZD),
    popularityThreshold: Math.round(popularityThreshold * 10) / 10,
    totalRevenueDZD,
    totalCostDZD,
    globalFoodCostPercent:
      totalRevenueDZD > 0 ? Math.round((totalCostDZD / totalRevenueDZD) * 1000) / 10 : 0,
  };
}

export const MENU_CLASS_LABELS: Record<
  MenuEngineeringClass,
  { label: string; advice: string }
> = {
  STAR: {
    label: "⭐ Star",
    advice: "Populaire et rentable : mettez-le en avant, ne touchez pas à la recette.",
  },
  PLOWHORSE: {
    label: "🐴 Cheval de labour",
    advice: "Se vend bien mais marge faible : augmentez légèrement le prix ou réduisez le coût matière.",
  },
  PUZZLE: {
    label: "🧩 Énigme",
    advice: "Très rentable mais peu vendu : meilleure photo, suggestion du serveur, placement en haut de carte.",
  },
  DOG: {
    label: "🐶 Poids mort",
    advice: "Peu vendu et peu rentable : retravaillez-le ou retirez-le de la carte.",
  },
};
