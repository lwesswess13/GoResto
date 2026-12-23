"use server";

import { requireTenantAccess } from "@/lib/rbac";
import {
  computeRestaurantInsights,
  RestaurantInsightsDTO,
} from "@/lib/ai/insights";

export async function generateRestaurantInsightsAction(
  restaurantId: string,
  sendTelegramBrief: boolean = false
): Promise<{ success: boolean; data?: RestaurantInsightsDTO; error?: string }> {
  try {
    await requireTenantAccess(restaurantId);
    const data = await computeRestaurantInsights(restaurantId, {
      sendTelegramBrief,
    });
    return { success: true, data };
  } catch (error) {
    console.error("Erreur generateRestaurantInsightsAction:", error);
    return {
      success: false,
      error: "Impossible de calculer les insights IA.",
    };
  }
}
