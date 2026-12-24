import { z } from "zod";
import { callGeminiStructured } from "./client";

export const SocialCaptionSchema = z.object({
  caption: z.string().trim().min(1).max(600),
  cta: z.string().trim().min(1).max(160),
  hashtags: z.array(z.string().trim().max(40)).min(1).max(6),
});

export const ReviewReplySuggestionSchema = z.object({
  reply: z.string().trim().min(5).max(800),
});

export async function generateSocialCaption(params: {
  restaurantName: string;
  dishName?: string;
  neighborhood?: string;
  language: "FR" | "DARIJA" | "AR";
  promoLabel?: string;
}): Promise<z.infer<typeof SocialCaptionSchema>> {
  const langLabel =
    params.language === "DARIJA"
      ? "darija algérien (caractères latins ou arabes naturels)"
      : params.language === "AR"
        ? "arabe moderne chaleureux"
        : "français appétissant";

  try {
    return await callGeminiStructured({
      systemPrompt: `Tu es le directeur marketing d'un restaurant à Alger (${params.restaurantName}).
Génère une légende courte qui donne faim pour Instagram/TikTok en ${langLabel}, un appel à l'action de réservation GoResto, et 3 à 5 hashtags locaux (ex: #Alger #FoodDZ).
Réponds uniquement en JSON: { "caption": string, "cta": string, "hashtags": string[] }.`,
      parts: [
        {
          text: `Restaurant: ${params.restaurantName}
Quartier: ${params.neighborhood || "Alger"}
Plat mis en avant: ${params.dishName || "Menu du jour"}
Promo: ${params.promoLabel || "Aucune"}`,
        },
      ],
      schema: SocialCaptionSchema,
      timeoutMs: 12_000,
    });
  } catch {
    const tagZone = params.neighborhood
      ? `#${params.neighborhood.replace(/\s+/g, "")}`
      : "#Alger";
    return {
      caption: params.dishName
        ? `Envie de ${params.dishName} ce soir chez ${params.restaurantName} ?`
        : `Une table chaleureuse vous attend chez ${params.restaurantName}.`,
      cta: "Réservez votre table en 10 secondes sur GoResto.",
      hashtags: ["#Alger", tagZone, "#FoodDZ", "#GoRestoDZ"],
    };
  }
}

export async function suggestReviewReply(params: {
  restaurantName: string;
  rating: number;
  comment: string;
  guestName?: string;
}): Promise<z.infer<typeof ReviewReplySuggestionSchema>> {
  try {
    return await callGeminiStructured({
      systemPrompt: `Tu es le gérant de ${params.restaurantName} à Alger.
Rédige une réponse humaine, chaleureuse et professionnelle (max 3 phrases) à cet avis client certifié. En cas de critique (note <= 3), reste courtois, reconnais le retour et invite le client à revenir.
Réponds uniquement en JSON: { "reply": string }.`,
      parts: [
        {
          text: `Client: ${params.guestName || "Client"}
Note: ${params.rating}/5
Commentaire: "${params.comment}"`,
        },
      ],
      schema: ReviewReplySuggestionSchema,
      timeoutMs: 12_000,
    });
  } catch {
    return {
      reply:
        params.rating >= 4
          ? `Merci beaucoup ${params.guestName || ""} pour votre visite chez ${params.restaurantName} ! Au plaisir de vous accueillir à nouveau très bientôt.`
          : `Merci pour votre retour ${params.guestName || ""}. Nous prenons vos remarques très au sérieux pour améliorer votre prochaine expérience chez ${params.restaurantName}.`,
    };
  }
}
