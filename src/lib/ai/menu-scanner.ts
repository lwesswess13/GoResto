import { z } from "zod";
import { callGeminiStructured, GeminiContentPart } from "./client";

export const ExtractedMenuItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).default(""),
  priceDzd: z.number().int().min(0).max(500_000),
  allergens: z.array(z.string().trim().max(40)).max(10).default([]),
});

export const ExtractedMenuCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  items: z.array(ExtractedMenuItemSchema).max(100),
});

export const ExtractedMenuSchema = z.object({
  categories: z.array(ExtractedMenuCategorySchema).min(1).max(30),
});

export type ExtractedMenuDTO = z.infer<typeof ExtractedMenuSchema>;
export type ExtractedMenuCategoryDTO = z.infer<typeof ExtractedMenuCategorySchema>;
export type ExtractedMenuItemDTO = z.infer<typeof ExtractedMenuItemSchema>;

const MENU_SCANNER_SYSTEM_PROMPT = `Tu es un expert en digitalisation de cartes de restaurants algériens (français / arabe / darija).
Analyse les photos de menu fournies et extrais TOUTES les catégories et plats lisibles.
Règles strictes :
- Réponds uniquement en JSON valide : { "categories": [{ "name": string, "items": [{ "name": string, "description": string, "priceDzd": number, "allergens": string[] }] }] }.
- Convertis les prix en entier DZD (ex: "1 400 DA" -> 1400, "1400" -> 1400). Si un prix est illisible, mets 0.
- Si un plat n'a pas de description sur la carte papier, rédige une courte description appétissante en français (max 15 mots).
- Déduis les allergènes évidents si applicable (ex: "Arachides", "Gluten", "Lait", "Fruits de mer", "Œufs"), sinon [].
- N'invente aucun plat absent des photos.`;

export async function scanMenuImagesWithVision(
  images: { mimeType: "image/jpeg" | "image/png" | "image/webp"; base64: string }[]
): Promise<ExtractedMenuDTO> {
  const parts: GeminiContentPart[] = [
    {
      text: "Extrais la carte complète de ce restaurant depuis ces photos au format JSON structuré.",
    },
    ...images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64,
      },
    })),
  ];

  return callGeminiStructured({
    systemPrompt: MENU_SCANNER_SYSTEM_PROMPT,
    parts,
    schema: ExtractedMenuSchema,
    timeoutMs: 45_000,
  });
}
