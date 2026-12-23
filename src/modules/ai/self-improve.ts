"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { computeSmartOverbookingRecommendation } from "@/modules/reservations/reliability";
import { subDays } from "date-fns";

export interface AiRecommendation {
  id: string;
  title: string;
  detail: string;
  impact: string;
  actionType?: "ENABLE_OVERBOOKING" | "ENABLE_AUTOCONFIRM";
  actionPayload?: { percent?: number };
}

export interface RestaurantAiInsights {
  source: "gemini" | "openai" | "heuristic";
  summary: string;
  metrics: {
    reviewsCount: number;
    avgRating: number;
    noShowRatePercent: number;
    topDish: string | null;
    quietestSlot: string | null;
  };
  recommendations: AiRecommendation[];
}

async function callLlmForSummary(prompt: string): Promise<{
  source: "gemini" | "openai" | "heuristic";
  text: string | null;
}> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 280, temperature: 0.3 },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { source: "gemini", text };
      }
    } catch {
      // Fallback to OpenAI or local heuristic
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 280,
          temperature: 0.3,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content?.trim();
        if (text) return { source: "openai", text };
      }
    } catch {
      // Fallback to local heuristic
    }
  }

  return { source: "heuristic", text: null };
}

export async function analyzeAndImproveRestaurantAction(
  restaurantId: string
): Promise<{ success: boolean; data?: RestaurantAiInsights; error?: string }> {
  try {
    await requireTenantAccess(restaurantId);

    const ninetyDaysAgo = subDays(new Date(), 90);
    const [restaurant, reservations, reviews, orderItems] = await Promise.all([
      prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: {
          id: true,
          name: true,
          averageRating: true,
          reviewsCount: true,
          defaultCapacity: true,
          isAutoConfirm: true,
          smartOverbookingEnabled: true,
          smartOverbookingMaxPercent: true,
          tables: { where: { isActive: true }, select: { maxCovers: true } },
        },
      }),
      prisma.reservation.findMany({
        where: {
          restaurantId,
          date: { gte: ninetyDaysAgo },
          status: { in: ["COMPLETED", "SEATED", "NO_SHOW", "CANCELLED_BY_CUSTOMER"] },
        },
        select: {
          time: true,
          status: true,
          covers: true,
          date: true,
          cancelledAt: true,
          updatedAt: true,
          billAmountDZD: true,
        },
      }),
      prisma.review.findMany({
        where: { restaurantId, status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: { rating: true, foodRating: true, serviceRating: true, comment: true },
      }),
      prisma.orderItem.findMany({
        where: { order: { restaurantId, createdAt: { gte: ninetyDaysAgo } } },
        select: { quantity: true, menuItem: { select: { nameFr: true } } },
      }),
    ]);

    if (!restaurant) {
      return { success: false, error: "Restaurant introuvable." };
    }

    const totalRes = reservations.length;
    const noShows = reservations.filter((r) => r.status === "NO_SHOW").length;
    const noShowRatePercent = totalRes > 0 ? Math.round((noShows / totalRes) * 100) : 0;

    // Plat le plus commandé
    const dishCounts = new Map<string, number>();
    for (const item of orderItems) {
      const name = item.menuItem.nameFr;
      dishCounts.set(name, (dishCounts.get(name) ?? 0) + item.quantity);
    }
    const topDish =
      Array.from(dishCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    // Créneau le plus calme
    const slotCounts = new Map<string, number>();
    for (const r of reservations) {
      slotCounts.set(r.time, (slotCounts.get(r.time) ?? 0) + 1);
    }
    const quietestSlot =
      Array.from(slotCounts.entries()).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;

    const tablesCapacity = restaurant.tables.reduce((s, t) => s + t.maxCovers, 0);
    const overbooking = computeSmartOverbookingRecommendation({
      history: reservations,
      capacity: tablesCapacity > 0 ? tablesCapacity : restaurant.defaultCapacity,
      maxAllowedPercent: restaurant.smartOverbookingMaxPercent,
    });

    const recommendations: AiRecommendation[] = [];

    if (!restaurant.smartOverbookingEnabled && overbooking.recommendedMarginPercent >= 5) {
      recommendations.push({
        id: "overbooking",
        title: `Activer la marge anti no-show (+${overbooking.recommendedMarginPercent}%)`,
        detail: `Votre taux de no-show est de ${noShowRatePercent}% sur 90 jours. Une marge sécurisée permet de compenser les tables vides.`,
        impact: `~${overbooking.estimatedRecoveredRevenueDZD.toLocaleString("fr-DZ")} DA récupérables`,
        actionType: "ENABLE_OVERBOOKING",
        actionPayload: { percent: overbooking.recommendedMarginPercent },
      });
    }

    if (!restaurant.isAutoConfirm && totalRes >= 5) {
      recommendations.push({
        id: "autoconfirm",
        title: "Passer en confirmation automatique",
        detail: "Les clients réservent plus souvent quand la confirmation est immédiate sans attente de validation manuelle.",
        impact: "Moins d'abandons de réservation",
        actionType: "ENABLE_AUTOCONFIRM",
      });
    }

    const lowServiceReviews = reviews.filter((r) => r.serviceRating <= 3).length;
    if (lowServiceReviews >= 2) {
      recommendations.push({
        id: "service",
        title: "Point d'attention sur l'accueil et le service",
        detail: `${lowServiceReviews} avis récents donnent 3/5 ou moins au service. Vérifiez les temps d'attente en heure de pointe.`,
        impact: "Amélioration de la note globale",
      });
    }

    if (quietestSlot) {
      recommendations.push({
        id: "promo-slot",
        title: `Dynamiser le créneau de ${quietestSlot}`,
        detail: `C'est votre horaire le moins réservé sur les 90 derniers jours. Une offre (-10% ou dessert offert) peut remplir ces tables.`,
        impact: "Hausse du taux d'occupation",
      });
    }

    const reviewSnippets = reviews
      .slice(0, 5)
      .map((r) => `[${r.rating}/5] ${r.comment.slice(0, 100)}`)
      .join(" | ");

    const llmPrompt = `Tu es conseiller opérationnel pour le restaurant "${restaurant.name}".
Données 90j: ${totalRes} réservations, ${noShowRatePercent}% no-show, note ${restaurant.averageRating}/5 (${restaurant.reviewsCount} avis), plat populaire: ${topDish ?? "aucun"}. Avis récents: ${reviewSnippets || "aucun"}.
Rédige en français naturel, direct et sans jargon marketing, un diagnostic en 2 phrases courtes avec la priorité n°1.`;

    const llm = await callLlmForSummary(llmPrompt);
    const fallbackSummary =
      totalRes === 0
        ? "Pas encore assez d'historique sur 90 jours pour dégager une tendance. Continuez à enregistrer vos réservations et commandes."
        : `Sur les 90 derniers jours : ${totalRes} réservations (${noShowRatePercent}% de no-show) et une note moyenne de ${restaurant.averageRating.toFixed(1)}/5.${topDish ? ` Votre plat le plus demandé est « ${topDish} ».` : ""}`;

    return {
      success: true,
      data: {
        source: llm.source,
        summary: llm.text ?? fallbackSummary,
        metrics: {
          reviewsCount: restaurant.reviewsCount,
          avgRating: restaurant.averageRating,
          noShowRatePercent,
          topDish,
          quietestSlot,
        },
        recommendations,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Analyse impossible.",
    };
  }
}

export async function applyAiRecommendationAction(
  restaurantId: string,
  actionType: "ENABLE_OVERBOOKING" | "ENABLE_AUTOCONFIRM",
  percent?: number
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    await requireTenantAccess(restaurantId, "manage_tables");

    if (actionType === "ENABLE_OVERBOOKING") {
      const clamped = Math.min(10, Math.max(5, Math.round(percent ?? 5)));
      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: {
          smartOverbookingEnabled: true,
          smartOverbookingMaxPercent: clamped,
        },
      });
      revalidatePath("/pro");
      revalidatePath("/pro/reservations");
      return { success: true, message: `Marge anti no-show (+${clamped}%) activée.` };
    }

    if (actionType === "ENABLE_AUTOCONFIRM") {
      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: { isAutoConfirm: true },
      });
      revalidatePath("/pro");
      revalidatePath("/pro/settings");
      return { success: true, message: "Confirmation automatique activée." };
    }

    return { success: false, error: "Action inconnue." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Impossible d'appliquer l'action.",
    };
  }
}

export async function runPlatformSelfAuditAction(): Promise<{
  success: boolean;
  alerts?: { restaurantId: string; name: string; issue: string }[];
  error?: string;
}> {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    return { success: false, error: "Accès administrateur requis." };
  }

  const restaurants = await prisma.restaurant.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      averageRating: true,
      reviewsCount: true,
      _count: {
        select: {
          reservations: { where: { status: "NO_SHOW" } },
          reports: { where: { status: "OPEN" } },
        },
      },
    },
    take: 50,
  });

  const alerts: { restaurantId: string; name: string; issue: string }[] = [];
  for (const r of restaurants) {
    if (r.reviewsCount >= 3 && r.averageRating < 3.2) {
      alerts.push({
        restaurantId: r.id,
        name: r.name,
        issue: `Note moyenne basse (${r.averageRating.toFixed(1)}/5 sur ${r.reviewsCount} avis)`,
      });
    }
    if (r._count.reports >= 2) {
      alerts.push({
        restaurantId: r.id,
        name: r.name,
        issue: `${r._count.reports} signalements ouverts en attente`,
      });
    }
  }

  return { success: true, alerts };
}
