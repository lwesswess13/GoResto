"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { runOwnerCopilotQuestion } from "@/lib/ai/copilot-tools";
import type { AssistantResponse, SuggestedAction } from "@/lib/ai/copilot-types";
import { sanitizeText } from "@/lib/security-guards";

const AskCopilotSchema = z.object({
  restaurantId: z.string().uuid(),
  question: z.string().trim().min(2).max(400),
});

export async function askOwnerCopilotAction(
  rawInput: z.input<typeof AskCopilotSchema>
): Promise<{
  success: boolean;
  response?: AssistantResponse;
  error?: string;
}> {
  try {
    const parsed = AskCopilotSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Question invalide." };
    }

    const { restaurantId, question } = parsed.data;
    const ctx = await requireTenantAccess(restaurantId);

    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return {
        success: false,
        error: "Accès réservé au propriétaire ou gérant.",
      };
    }

    const cleanQuestion = sanitizeText(question, 400);
    const response = await runOwnerCopilotQuestion(restaurantId, cleanQuestion);

    return {
      success: true,
      response,
    };
  } catch (error) {
    console.error("Erreur askOwnerCopilotAction:", error);
    return {
      success: false,
      error: "Impossible d'interroger le Copilot pour le moment.",
    };
  }
}

export async function executeCopilotSuggestedAction(
  restaurantId: string,
  action: SuggestedAction
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const ctx = await requireTenantAccess(restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return {
        success: false,
        error: "Accès réservé au propriétaire ou gérant.",
      };
    }

    if (action.type === "UPDATE_PRICE") {
      const menuItemId = String(action.payload.menuItemId ?? "");
      const deltaDZD = Number(action.payload.deltaDZD ?? 50);
      const item = await prisma.menuItem.findFirst({
        where: { id: menuItemId, category: { restaurantId } },
      });
      if (!item) {
        return { success: false, error: "Plat introuvable." };
      }
      const nextPrice = Math.max(50, item.priceDZD + deltaDZD);
      await prisma.menuItem.update({
        where: { id: item.id },
        data: { priceDZD: nextPrice },
      });
      revalidatePath("/pro/menu");
      revalidatePath("/pro/pos");
      return {
        success: true,
        message: `Prix de "${item.nameFr}" mis à jour : ${nextPrice.toLocaleString("fr-DZ")} DA.`,
      };
    }

    if (action.type === "TOGGLE_STOCK") {
      const menuItemId = String(action.payload.menuItemId ?? "");
      const item = await prisma.menuItem.findFirst({
        where: { id: menuItemId, category: { restaurantId } },
      });
      if (!item) {
        return { success: false, error: "Plat introuvable." };
      }
      const nextAvail = !item.isAvailable;
      await prisma.menuItem.update({
        where: { id: item.id },
        data: { isAvailable: nextAvail },
      });
      revalidatePath("/pro/menu");
      revalidatePath("/pro/pos");
      return {
        success: true,
        message: nextAvail
          ? `"${item.nameFr}" remis en stock.`
          : `"${item.nameFr}" passé en rupture de stock.`,
      };
    }

    if (action.type === "CREATE_PROMO") {
      const discountPercent = Math.max(
        5,
        Math.min(50, Number(action.payload.discountPercent ?? 15))
      );
      const title = String(
        action.payload.title ?? `Offre Flash -${discountPercent}%`
      );
      const code = `IA${discountPercent}${Date.now().toString().slice(-3)}`;
      await prisma.promotion.create({
        data: {
          restaurantId,
          name: title,
          code,
          discountType: "PERCENT",
          discountValue: discountPercent,
          isActive: true,
        },
      });
      revalidatePath("/pro/promotions");
      return {
        success: true,
        message: `Promo "${title}" créée (code : ${code}).`,
      };
    }

    if (action.type === "HIGHLIGHT_QR") {
      const menuItemId = String(action.payload.menuItemId ?? "");
      const item = await prisma.menuItem.findFirst({
        where: { id: menuItemId, category: { restaurantId } },
      });
      if (!item) {
        return { success: false, error: "Plat introuvable." };
      }
      const tag = "⭐ Coup de cœur du Chef";
      const nextDesc = item.description?.includes(tag)
        ? item.description
        : `${tag}${item.description ? ` — ${item.description}` : ""}`;
      await prisma.menuItem.update({
        where: { id: item.id },
        data: { description: nextDesc },
      });
      revalidatePath("/pro/menu");
      return {
        success: true,
        message: `"${item.nameFr}" mis en avant sur votre carte QR.`,
      };
    }

    return { success: false, error: "Type d'action non supporté côté serveur." };
  } catch (error) {
    console.error("Erreur executeCopilotSuggestedAction:", error);
    return {
      success: false,
      error: "Impossible d'exécuter l'action demandée.",
    };
  }
}
