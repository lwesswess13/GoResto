import prisma from "@/lib/prisma";
import { subDays, startOfDay } from "date-fns";
import { z } from "zod";
import { callGeminiStructured } from "./client";
import { formatDZD } from "@/lib/algeria-formatters";
import { computeChannelRevenueBreakdown } from "@/lib/revenue-analytics";
import type {
  AssistantResponse,
  MenuDishStat,
  SuggestedAction,
} from "./copilot-types";

const CopilotPlanSchema = z.object({
  tool: z.enum([
    "MENU_PROFITABILITY",
    "ANOMALY_DETECTION",
    "VIP_RETENTION",
    "REVENUE_BREAKDOWN",
    "UPCOMING_RESERVATIONS",
  ]),
  days: z.number().int().min(1).max(365).default(30),
});

const CopilotAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(1500),
});

function computeDishCostDZD(
  ingredients: {
    quantityRequired: number;
    ingredient: { costPerUnitDZD: number };
  }[]
): number | null {
  if (!ingredients || ingredients.length === 0) return null;
  const total = ingredients.reduce(
    (sum, item) => sum + item.quantityRequired * item.ingredient.costPerUnitDZD,
    0
  );
  return total > 0 ? Math.round(total) : null;
}

export async function getMenuProfitabilityStats(
  restaurantId: string,
  days: number = 30
) {
  const since = subDays(new Date(), days);
  const items = await prisma.orderItem.findMany({
    where: {
      order: {
        restaurantId,
        status: { in: ["PAID", "COMPLETED", "SERVED"] },
        isNoShow: false,
        createdAt: { gte: since },
      },
    },
    include: {
      menuItem: {
        select: {
          id: true,
          nameFr: true,
          priceDZD: true,
          ingredients: {
            select: {
              quantityRequired: true,
              ingredient: { select: { costPerUnitDZD: true } },
            },
          },
        },
      },
    },
  });

  const byDish = new Map<
    string,
    {
      menuItemId: string;
      name: string;
      qty: number;
      priceDZD: number;
      costPriceDZD: number | null;
      revenueDZD: number;
    }
  >();

  for (const it of items) {
    const key = it.menuItemId;
    const costPriceDZD = computeDishCostDZD(it.menuItem.ingredients);
    const prev = byDish.get(key) ?? {
      menuItemId: it.menuItem.id,
      name: it.menuItem.nameFr,
      qty: 0,
      priceDZD: it.menuItem.priceDZD,
      costPriceDZD,
      revenueDZD: 0,
    };
    prev.qty += it.quantity;
    prev.revenueDZD += it.totalPriceDZD;
    byDish.set(key, prev);
  }

  const rawList = Array.from(byDish.values());
  const avgQty =
    rawList.length > 0
      ? rawList.reduce((s, d) => s + d.qty, 0) / rawList.length
      : 0;

  const enriched: MenuDishStat[] = rawList.map((d) => {
    const missingCostPrice = d.costPriceDZD === null;
    const marginDZD =
      d.costPriceDZD !== null ? d.priceDZD - d.costPriceDZD : null;
    const foodCostPercent =
      d.costPriceDZD !== null && d.priceDZD > 0
        ? Math.round((d.costPriceDZD / d.priceDZD) * 100)
        : null;

    const highVolume = d.qty >= avgQty;
    // Si costPrice manquant, on considère la marge comme élevée par défaut si prix >= 800 DA pour ne pas pénaliser à tort
    const highMargin =
      foodCostPercent !== null ? foodCostPercent <= 35 : d.priceDZD >= 800;

    let bcgCategory: MenuDishStat["bcgCategory"];
    if (highVolume && highMargin) bcgCategory = "STAR";
    else if (!highVolume && highMargin) bcgCategory = "PUZZLE";
    else if (highVolume && !highMargin) bcgCategory = "PLOWHORSE";
    else bcgCategory = "DOG";

    return {
      menuItemId: d.menuItemId,
      name: d.name,
      qty: d.qty,
      priceDZD: d.priceDZD,
      costPriceDZD: d.costPriceDZD,
      missingCostPrice,
      revenueDZD: d.revenueDZD,
      marginDZD,
      foodCostPercent,
      bcgCategory,
    };
  });

  const sorted = [...enriched].sort((a, b) => b.revenueDZD - a.revenueDZD);

  const matrix: Record<MenuDishStat["bcgCategory"], MenuDishStat[]> = {
    STAR: sorted.filter((d) => d.bcgCategory === "STAR"),
    PUZZLE: sorted.filter((d) => d.bcgCategory === "PUZZLE"),
    PLOWHORSE: sorted.filter((d) => d.bcgCategory === "PLOWHORSE"),
    DOG: sorted.filter((d) => d.bcgCategory === "DOG"),
  };

  return {
    periodDays: days,
    topDishes: sorted.slice(0, 5),
    leastSoldDishes: sorted.slice(-3).reverse(),
    matrix,
  };
}

export async function getAnomalyDetectionStats(
  restaurantId: string,
  days: number = 30
) {
  const since = subDays(new Date(), days);
  const alerts: Array<{
    severity: "HIGH" | "MEDIUM" | "LOW";
    title: string;
    detail: string;
    metric?: string;
  }> = [];
  const suggestedActions: SuggestedAction[] = [];

  const [cancelledAfterKds, menuItems, takeawayNoShows] = await Promise.all([
    prisma.tableOrder.findMany({
      where: {
        restaurantId,
        status: "CANCELLED",
        isNoShow: false,
        submittedAt: { not: null },
        updatedAt: { gte: since },
      },
      include: {
        diningTable: { select: { name: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
    prisma.menuItem.findMany({
      where: { category: { restaurantId }, isAvailable: true },
      select: {
        id: true,
        nameFr: true,
        priceDZD: true,
        ingredients: {
          select: {
            quantityRequired: true,
            ingredient: { select: { costPerUnitDZD: true } },
          },
        },
      },
    }),
    prisma.tableOrder.count({
      where: {
        restaurantId,
        orderType: "TAKEAWAY",
        isNoShow: true,
        createdAt: { gte: since },
      },
    }),
  ]);

  if (cancelledAfterKds.length > 0) {
    const totalCancelledDZD = cancelledAfterKds.reduce(
      (s, o) => s + o.totalAmountDZD,
      0
    );
    alerts.push({
      severity: cancelledAfterKds.length >= 3 ? "HIGH" : "MEDIUM",
      title: `${cancelledAfterKds.length} annulation(s) après envoi cuisine (KDS)`,
      detail: `Tables/canaux concernés : ${cancelledAfterKds
        .slice(0, 3)
        .map((o) => o.diningTable?.name ?? o.orderType)
        .join(", ")}.`,
      metric: `${formatDZD(totalCancelledDZD)} annulés`,
    });
  }

  for (const item of menuItems) {
    const costDZD = computeDishCostDZD(item.ingredients);
    if (costDZD !== null && item.priceDZD > 0) {
      const ratio = costDZD / item.priceDZD;
      if (ratio > 0.35) {
        const pct = Math.round(ratio * 100);
        alerts.push({
          severity: ratio > 0.45 ? "HIGH" : "MEDIUM",
          title: `Coût matière élevé : ${item.nameFr}`,
          detail: `Coût ${formatDZD(costDZD)} pour un prix de vente de ${formatDZD(item.priceDZD)} (seuil cible ≤ 35%).`,
          metric: `${pct}% food cost`,
        });
        if (suggestedActions.length < 3) {
          suggestedActions.push({
            id: `price-${item.id}`,
            label: `Ajuster ${item.nameFr} (+50 DA)`,
            type: "UPDATE_PRICE",
            payload: { menuItemId: item.id, deltaDZD: 50, name: item.nameFr },
          });
        }
      }
    }
  }

  if (takeawayNoShows > 0) {
    alerts.push({
      severity: takeawayNoShows >= 3 ? "HIGH" : "LOW",
      title: `${takeawayNoShows} commande(s) Click & Collect non récupérée(s)`,
      detail:
        "Le bouclier anti-no-show bloque automatiquement les numéros récidivistes après 2 absences.",
      metric: `${takeawayNoShows} no-show(s)`,
    });
  }

  const severityOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  if (alerts.length > 0) {
    suggestedActions.push({
      id: "nav-finances",
      label: "Voir les Finances & Clôture Z",
      type: "NAVIGATE",
      payload: { href: "/pro/finances" },
    });
  }

  return { alerts, suggestedActions };
}

export async function getVipRetentionStats(
  restaurantId: string,
  inactiveDays: number = 21
) {
  const cutoff = subDays(new Date(), inactiveDays);
  const [restaurant, customers] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { name: true },
    }),
    prisma.customer.findMany({
      where: {
        restaurantId,
        OR: [{ tags: { has: "VIP" } }, { totalVisits: { gte: 2 } }],
        lastVisitAt: { lt: cutoff },
      },
      orderBy: { totalSpentDZD: "desc" },
      take: 6,
      include: {
        orders: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            items: {
              take: 1,
              include: { menuItem: { select: { nameFr: true } } },
            },
          },
        },
      },
    }),
  ]);

  const restoName = restaurant?.name ?? "notre restaurant";

  const formatted = customers.map((c) => {
    const lastDish =
      c.orders[0]?.items[0]?.menuItem?.nameFr ?? null;
    const dishMention = lastDish
      ? ` Votre ${lastDish} vous attend !`
      : "";
    const draftMessage = `Salam ${c.fullName}, cela fait un moment que nous ne vous avons pas vu chez ${restoName} !${dishMention} Revenez cette semaine et profitez d'une attention spéciale VIP.`;

    return {
      name: c.fullName,
      phone: c.phone,
      visits: c.totalVisits,
      lastDish,
      draftMessage,
    };
  });

  const suggestedActions: SuggestedAction[] = formatted
    .slice(0, 2)
    .map((c, idx) => ({
      id: `wa-${idx}`,
      label: `Relancer ${c.name} sur WhatsApp`,
      type: "SEND_WHATSAPP",
      payload: { phone: c.phone, message: c.draftMessage },
    }));

  return {
    inactiveDays,
    customers: formatted,
    suggestedActions,
  };
}

export async function getRevenueBreakdown(
  restaurantId: string,
  days: number = 7
) {
  const since = subDays(new Date(), days);
  const breakdown = await computeChannelRevenueBreakdown(restaurantId, {
    from: since,
    to: new Date(),
  });

  return {
    periodDays: days,
    totalDZD: breakdown.totalRevenue,
    dineInDZD: breakdown.dineInRevenue,
    takeawayDZD: breakdown.takeawayRevenue,
    cashDZD: breakdown.totalCashDZD,
    cardDZD: breakdown.totalCardDZD,
    ordersCount: breakdown.totalOrders,
  };
}

export async function getUpcomingReservationsSummary(restaurantId: string) {
  const today = startOfDay(new Date());
  const rows = await prisma.reservation.findMany({
    where: {
      restaurantId,
      date: { gte: today },
      status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
    },
    select: { status: true, covers: true, requiresManualConfirm: true },
  });

  return {
    totalActiveBookings: rows.length,
    totalCovers: rows.reduce((s, r) => s + r.covers, 0),
    pendingConfirmation: rows.filter((r) => r.status === "PENDING").length,
    manualConfirmAlerts: rows.filter((r) => r.requiresManualConfirm).length,
  };
}

function fallbackRouteQuestion(question: string): z.infer<typeof CopilotPlanSchema> {
  const q = question.toLowerCase();
  if (
    q.includes("anomalie") ||
    q.includes("annul") ||
    q.includes("marge") ||
    q.includes("coût") ||
    q.includes("cout") ||
    q.includes("alerte")
  ) {
    return { tool: "ANOMALY_DETECTION", days: 30 };
  }
  if (q.includes("vip") || q.includes("relance") || q.includes("whatsapp") || q.includes("absent")) {
    return { tool: "VIP_RETENTION", days: 21 };
  }
  if (q.includes("cash") || q.includes("cib") || q.includes("encaiss") || q.includes("chiffre")) {
    return { tool: "REVENUE_BREAKDOWN", days: q.includes("mois") ? 30 : 7 };
  }
  if (q.includes("réserv") || q.includes("couvert")) {
    return { tool: "UPCOMING_RESERVATIONS", days: 7 };
  }
  return { tool: "MENU_PROFITABILITY", days: 30 };
}

export async function runOwnerCopilotQuestion(
  restaurantId: string,
  question: string
): Promise<AssistantResponse> {
  let plan: z.infer<typeof CopilotPlanSchema>;
  try {
    plan = await callGeminiStructured({
      systemPrompt:
        'Choisis l\'outil lecture seule adapté à la question du restaurateur. Réponds en JSON: { "tool": "MENU_PROFITABILITY" | "ANOMALY_DETECTION" | "VIP_RETENTION" | "REVENUE_BREAKDOWN" | "UPCOMING_RESERVATIONS", "days": number }.',
      parts: [{ text: question }],
      schema: CopilotPlanSchema,
      timeoutMs: 8_000,
    });
  } catch {
    plan = fallbackRouteQuestion(question);
  }

  let data: unknown;
  let card: AssistantResponse["card"];
  const suggestedActions: SuggestedAction[] = [];

  if (plan.tool === "MENU_PROFITABILITY") {
    const stats = await getMenuProfitabilityStats(restaurantId, plan.days);
    data = stats;

    if (stats.topDishes.length === 0) {
      card = {
        type: "EMPTY_STATE",
        data: {
          reason: `Aucune vente clôturée trouvée sur les ${stats.periodDays} derniers jours.`,
          ctaLabel: "Ouvrir la caisse POS",
          ctaHref: "/pro/pos",
        },
      };
      suggestedActions.push({
        id: "nav-pos",
        label: "Prendre une commande POS",
        type: "NAVIGATE",
        payload: { href: "/pro/pos" },
      });
    } else {
      card = {
        type: "MENU_PROFITABILITY",
        data: stats,
      };
      const plowhorse = stats.matrix.PLOWHORSE[0];
      const puzzle = stats.matrix.PUZZLE[0];
      if (plowhorse) {
        suggestedActions.push({
          id: `price-${plowhorse.menuItemId}`,
          label: `Ajuster ${plowhorse.name} (+50 DA)`,
          type: "UPDATE_PRICE",
          payload: {
            menuItemId: plowhorse.menuItemId,
            deltaDZD: 50,
            name: plowhorse.name,
          },
        });
      }
      if (puzzle) {
        suggestedActions.push({
          id: `qr-${puzzle.menuItemId}`,
          label: `Mettre en avant ${puzzle.name} (QR)`,
          type: "HIGHLIGHT_QR",
          payload: { menuItemId: puzzle.menuItemId, name: puzzle.name },
        });
      }
      suggestedActions.push({
        id: "promo-lunch",
        label: "Créer promo -15% ce midi",
        type: "CREATE_PROMO",
        payload: { discountPercent: 15, title: "Offre Flash Midi -15%" },
      });
    }
  } else if (plan.tool === "ANOMALY_DETECTION") {
    const anomaly = await getAnomalyDetectionStats(restaurantId, plan.days);
    data = anomaly;
    card = {
      type: "ANOMALY_DETECTION",
      data: { alerts: anomaly.alerts },
    };
    suggestedActions.push(...anomaly.suggestedActions);
  } else if (plan.tool === "VIP_RETENTION") {
    const vip = await getVipRetentionStats(restaurantId, plan.days);
    data = vip;
    if (vip.customers.length === 0) {
      card = {
        type: "EMPTY_STATE",
        data: {
          reason: `Aucun client VIP inactif depuis plus de ${vip.inactiveDays} jours.`,
          ctaLabel: "Voir le fichier clients",
          ctaHref: "/pro/reservations",
        },
      };
    } else {
      card = {
        type: "VIP_RETENTION",
        data: {
          inactiveDays: vip.inactiveDays,
          customers: vip.customers,
        },
      };
      suggestedActions.push(...vip.suggestedActions);
    }
  } else if (plan.tool === "REVENUE_BREAKDOWN") {
    const rev = await getRevenueBreakdown(restaurantId, plan.days);
    data = rev;
    card = {
      type: "CASH_CLOSE",
      data: rev,
    };
    suggestedActions.push({
      id: "nav-finances",
      label: "Ouvrir Finances & Clôture Z",
      type: "NAVIGATE",
      payload: { href: "/pro/finances" },
    });
  } else {
    data = await getUpcomingReservationsSummary(restaurantId);
    suggestedActions.push({
      id: "nav-res",
      label: "Gérer les réservations",
      type: "NAVIGATE",
      payload: { href: "/pro/reservations" },
    });
  }

  try {
    const synthesized = await callGeminiStructured({
      systemPrompt:
        'Tu es le Copilot financier et opérationnel d\'un restaurateur algérien sur GoResto. Réponds de façon concise, naturelle en français, chiffrée en DA, et actionnable à partir UNIQUEMENT des données fournies. Ne retourne jamais de JSON brut dans le texte. Réponds en JSON: { "answer": string }.',
      parts: [
        {
          text: `Question: ${question}\nDonnées mesurées (${plan.tool}): ${JSON.stringify(data)}`,
        },
      ],
      schema: CopilotAnswerSchema,
      timeoutMs: 10_000,
    });
    return {
      message: synthesized.answer,
      card,
      suggestedActions,
    };
  } catch {
    // Fallback déterministe 100% naturel en français (jamais de JSON brut)
    if (plan.tool === "MENU_PROFITABILITY") {
      const m = data as Awaited<ReturnType<typeof getMenuProfitabilityStats>>;
      if (m.topDishes.length === 0) {
        return {
          message: `Aucune vente clôturée n'a encore été enregistrée sur les ${m.periodDays} derniers jours. Dès que vous encaissez des commandes sur le POS ou en Click & Collect, j'analyserai vos plats les plus rentables.`,
          card,
          suggestedActions,
        };
      }
      const best = m.topDishes[0];
      const missingCostCount = m.topDishes.filter((d) => d.missingCostPrice).length;
      const costNote =
        missingCostCount > 0
          ? ` Attention : ${missingCostCount} plat(s) n'ont pas encore de coût matière configuré.`
          : "";
      return {
        message: `Sur les ${m.periodDays} derniers jours, votre plat leader est ${best.name} avec ${formatDZD(best.revenueDZD)} pour ${best.qty} vente${best.qty > 1 ? "s" : ""}.${costNote}`,
        card,
        suggestedActions,
      };
    }

    if (plan.tool === "ANOMALY_DETECTION") {
      const a = data as Awaited<ReturnType<typeof getAnomalyDetectionStats>>;
      return {
        message:
          a.alerts.length === 0
            ? "Aucune anomalie critique détectée sur votre caisse ou vos marges sur la période."
            : `J'ai détecté ${a.alerts.length} alerte(s) sur votre caisse et vos coûts matière. Priorité : ${a.alerts[0].title}.`,
        card,
        suggestedActions,
      };
    }

    if (plan.tool === "VIP_RETENTION") {
      const v = data as Awaited<ReturnType<typeof getVipRetentionStats>>;
      return {
        message:
          v.customers.length === 0
            ? `Bonne nouvelle : aucun client VIP n'est inactif depuis plus de ${v.inactiveDays} jours.`
            : `${v.customers.length} client(s) fidèle(s) ne sont pas revenus depuis ${v.inactiveDays} jours. Vous pouvez les relancer en un clic sur WhatsApp ci-dessous.`,
        card,
        suggestedActions,
      };
    }

    if (plan.tool === "REVENUE_BREAKDOWN") {
      const r = data as Awaited<ReturnType<typeof getRevenueBreakdown>>;
      return {
        message: `Sur les ${r.periodDays} derniers jours, vous avez encaissé ${formatDZD(r.totalDZD)} sur ${r.ordersCount} commande(s) (Sur place : ${formatDZD(r.dineInDZD)} · Click & Collect : ${formatDZD(r.takeawayDZD)}).`,
        card,
        suggestedActions,
      };
    }

    const u = data as Awaited<ReturnType<typeof getUpcomingReservationsSummary>>;
    return {
      message: `Vous avez ${u.totalActiveBookings} réservation(s) à venir pour ${u.totalCovers} couvert(s), dont ${u.pendingConfirmation} en attente de confirmation.`,
      card,
      suggestedActions,
    };
  }
}
