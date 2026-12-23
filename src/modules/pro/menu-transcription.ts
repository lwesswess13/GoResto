import { PrepStation } from "@prisma/client";
import { z } from "zod";

export const TranscribedMenuItemSchema = z.object({
  nameFr: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  priceDZD: z.number().int().min(10).max(500000),
  station: z
    .enum(["HOT_KITCHEN", "COLD_KITCHEN", "BAR", "PASTRY", "GRILL"])
    .default("HOT_KITCHEN"),
});

export const TranscribedMenuCategorySchema = z.object({
  nameFr: z.string().trim().min(1).max(80),
  nameAr: z.string().trim().max(80).optional().nullable(),
  items: z.array(TranscribedMenuItemSchema).min(1),
});

export const TranscribedMenuPayloadSchema = z.object({
  categories: z.array(TranscribedMenuCategorySchema).min(1),
});

export type TranscribedMenuItem = z.infer<typeof TranscribedMenuItemSchema>;
export type TranscribedMenuCategory = z.infer<typeof TranscribedMenuCategorySchema>;
export type TranscribedMenuPayload = z.infer<typeof TranscribedMenuPayloadSchema>;

/**
 * Infère la station de préparation KDS à partir du nom de la catégorie ou du plat.
 */
export function inferPrepStation(categoryName: string, itemName: string): PrepStation {
  const combined = `${categoryName} ${itemName}`.toLowerCase();

  if (
    /(boisson|jus|café|cafe|thé|the|eau|soda|mojito|milkshake|smoothie|citronnade|مشروب|عصير|قهوة|شاي)/i.test(
      combined
    )
  ) {
    return "BAR";
  }

  if (
    /(dessert|glace|tiramisu|crêpe|crepe|gâteau|gateau|tarte|pâtisserie|patisserie|flan|mousse|تحلية|حلويات)/i.test(
      combined
    )
  ) {
    return "PASTRY";
  }

  if (/(grill|brochette|côtelette|cotelette|entrecôte|entrecote|méchoui|mechoui|مشوي|مشويات)/i.test(combined)) {
    return "GRILL";
  }

  if (/(salade|entrée|entree|mezze|mezzé|carpaccio|tartare|سلطة|مقبلات)/i.test(combined)) {
    return "COLD_KITCHEN";
  }

  return "HOT_KITCHEN";
}

/**
 * Extrait un prix en Dinars Algériens depuis une ligne de menu (ex: "1 200 DA", "950 DZD", "1200da").
 */
export function extractPriceDZDFromLine(line: string): {
  priceDZD: number | null;
  cleanedText: string;
} {
  // Match prices like "1 200 DA", "1200 DZD", "1.200 da", or trailing numbers >= 50
  const currencyMatch = line.match(
    /(?:^|[\s\-–—•:])(\d{1,3}(?:[\s.]\d{3})+|\d{2,6})\s*(?:da|dzd|دج|د\.ج)\b/i
  );

  if (currencyMatch) {
    const numeric = Number(currencyMatch[1].replace(/[\s.]/g, ""));
    if (Number.isFinite(numeric) && numeric >= 10) {
      const cleanedText = line
        .replace(currencyMatch[0], " ")
        .replace(/[\s\-–—•.:]+$/g, "")
        .trim();
      return { priceDZD: Math.round(numeric), cleanedText };
    }
  }

  // Fallback: trailing price without currency symbol (e.g. "Couscous Royal .... 1800")
  const trailingMatch = line.match(/(?:[\s.\-–—]{2,}|\s)(\d{2,6})\s*$/);
  if (trailingMatch) {
    const numeric = Number(trailingMatch[1]);
    if (Number.isFinite(numeric) && numeric >= 50 && numeric <= 100000) {
      const cleanedText = line
        .slice(0, trailingMatch.index)
        .replace(/[\s\-–—•.:]+$/g, "")
        .trim();
      return { priceDZD: Math.round(numeric), cleanedText };
    }
  }

  return { priceDZD: null, cleanedText: line.trim() };
}

/**
 * Parse un texte brut de menu (issu d'un OCR ou collé par le restaurateur)
 * en catégories et plats structurés au format GoResto.
 */
export function parseMenuTextToStructuredCategories(
  rawText: string
): TranscribedMenuCategory[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const categories: TranscribedMenuCategory[] = [];
  let currentCategory: TranscribedMenuCategory = {
    nameFr: "Carte Principale",
    nameAr: null,
    items: [],
  };

  for (const line of lines) {
    const { priceDZD, cleanedText } = extractPriceDZDFromLine(line);

    if (priceDZD !== null && cleanedText.length >= 2) {
      // Séparer éventuellement nom et description via " - ", " : ", ou "("
      let nameFr = cleanedText;
      let description: string | null = null;

      const sepMatch = cleanedText.match(/^([^(\-–:]+?)\s*(?:[-–:]\s*(.+)|\(([^)]+)\))$/);
      if (sepMatch) {
        nameFr = sepMatch[1].trim();
        description = (sepMatch[2] || sepMatch[3] || "").trim() || null;
      }

      currentCategory.items.push({
        nameFr: nameFr.slice(0, 120),
        nameAr: null,
        description: description ? description.slice(0, 500) : null,
        priceDZD,
        station: inferPrepStation(currentCategory.nameFr, nameFr),
      });
      continue;
    }

    // Ligne sans prix : si elle n'est pas en MAJUSCULES et ressemble à une description
    // (commence par une minuscule, contient une virgule, ou fait au moins 3 mots),
    // on l'attache au plat précédent.
    const isAllCaps = line === line.toUpperCase() && /[A-ZÀ-ÖØ-Þ]/.test(line);
    const wordCount = line.split(/\s+/).length;
    const looksLikeDescription =
      currentCategory.items.length > 0 &&
      !isAllCaps &&
      (/^[a-zàâäéèêëïîôöùûüç(]/.test(line) || line.includes(",") || wordCount >= 3);

    if (looksLikeDescription) {
      const lastItem = currentCategory.items[currentCategory.items.length - 1];
      lastItem.description = lastItem.description
        ? `${lastItem.description} ${line}`.slice(0, 500)
        : line.slice(0, 500);
    } else if (line.length <= 60) {
      if (currentCategory.items.length > 0) {
        categories.push(currentCategory);
      }
      currentCategory = {
        nameFr: line.replace(/[:\-–=*#]+$/g, "").trim().slice(0, 80) || "Autre",
        nameAr: null,
        items: [],
      };
    }
  }

  if (currentCategory.items.length > 0) {
    categories.push(currentCategory);
  }

  return categories;
}
