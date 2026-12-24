import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { subDays } from "date-fns";

export interface ImprovementProposal {
  id: string;
  area: "COPY" | "FLOW" | "BUSINESS_RULE" | "SEARCH";
  title: string;
  rationale: string;
  actionLabel: string;
  actionType: "CREATE_ALIAS" | "ENABLE_OVERBOOKING" | "REVIEW_COPY" | "ADJUST_CAPACITY";
  payload?: Record<string, string | number>;
}

export interface SelfImproveCycleResult {
  aliasesCreatedOrUpdated: number;
  restaurantReportsGenerated: number;
  platformReportId: string;
  topFrictionsCount: number;
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

async function generateLlmDiagnostic(prompt: string): Promise<string | null> {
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
            generationConfig: { maxOutputTokens: 240, temperature: 0.25 },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) return txt;
      }
    } catch {
      // Fallback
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
          max_tokens: 240,
          temperature: 0.25,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const txt = json?.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      }
    } catch {
      // Fallback
    }
  }

  return null;
}

/**
 * 1. Auto-tuning des alias de recherche à partir des recherches sans résultat
 */
async function autoTuneSearchAliases(since: Date): Promise<number> {
  const failedSearches = await prisma.analyticsEvent.findMany({
    where: {
      eventType: "SEARCH_NO_RESULTS",
      createdAt: { gte: since },
      query: { not: null },
    },
    select: { query: true },
  });

  if (failedSearches.length === 0) return 0;

  const [restaurants, communes, wilayas] = await Promise.all([
    prisma.restaurant.findMany({
      where: { status: "ACTIVE" },
      select: { name: true, neighborhood: true },
    }),
    prisma.commune.findMany({ select: { nameFr: true } }),
    prisma.wilaya.findMany({ select: { nameFr: true } }),
  ]);

  const dictionary = Array.from(
    new Set([
      ...restaurants.map((r) => r.name),
      ...restaurants.map((r) => r.neighborhood).filter((v): v is string => Boolean(v)),
      ...communes.map((c) => c.nameFr),
      ...wilayas.map((w) => w.nameFr),
    ])
  );

  const queryCounts = new Map<string, number>();
  for (const row of failedSearches) {
    if (!row.query) continue;
    const norm = normalizeStr(row.query);
    if (norm.length >= 3) {
      queryCounts.set(norm, (queryCounts.get(norm) ?? 0) + 1);
    }
  }

  let updated = 0;
  for (const [alias, count] of queryCounts.entries()) {
    let bestTarget: string | null = null;
    let bestDist = Infinity;

    for (const candidate of dictionary) {
      const normCand = normalizeStr(candidate);
      if (normCand.includes(alias) || alias.includes(normCand)) {
        bestTarget = candidate;
        bestDist = 0;
        break;
      }
      const dist = levenshtein(alias, normCand);
      const maxAllowed = Math.max(2, Math.floor(normCand.length * 0.35));
      if (dist <= maxAllowed && dist < bestDist) {
        bestDist = dist;
        bestTarget = candidate;
      }
    }

    if (bestTarget) {
      await prisma.searchAlias.upsert({
        where: { alias },
        update: { targetQuery: bestTarget, hitCount: { increment: count } },
        create: { alias, targetQuery: bestTarget, hitCount: count },
      });
      updated++;
    }
  }

  return updated;
}

/**
 * 2. Génération des rapports proactifs par restaurant
 */
async function generateProactiveRestaurantReports(since: Date): Promise<number> {
  const restaurants = await prisma.restaurant.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      smartOverbookingEnabled: true,
      reviews: {
        where: { createdAt: { gte: since }, rating: { lte: 3 } },
        select: { comment: true, rating: true },
        take: 10,
      },
      _count: {
        select: {
          reservations: { where: { createdAt: { gte: since }, status: "NO_SHOW" } },
        },
      },
    },
    take: 30,
  });

  const noSlotEvents = await prisma.analyticsEvent.groupBy({
    by: ["restaurantId"],
    where: {
      eventType: "NO_SLOTS_AVAILABLE",
      createdAt: { gte: since },
      restaurantId: { not: null },
    },
    _count: { id: true },
  });
  const noSlotMap = new Map(
    noSlotEvents.map((e) => [e.restaurantId!, e._count.id])
  );

  let createdCount = 0;
  for (const r of restaurants) {
    const proposals: ImprovementProposal[] = [];
    const noSlots = noSlotMap.get(r.id) ?? 0;

    if (noSlots >= 3) {
      proposals.push({
        id: `cap-${r.id}`,
        area: "BUSINESS_RULE",
        title: `${noSlots} tentatives de réservation bloquées faute de table`,
        rationale: "Des créneaux affichent complet. Ouvrir 1 ou 2 tables supplémentaires sur le service du soir augmenterait vos couverts.",
        actionLabel: "Ajuster la capacité",
        actionType: "ADJUST_CAPACITY",
        payload: { restaurantId: r.id },
      });
    }

    if (!r.smartOverbookingEnabled && r._count.reservations >= 3) {
      proposals.push({
        id: `ob-${r.id}`,
        area: "BUSINESS_RULE",
        title: `${r._count.reservations} no-shows détectés sur 7 jours`,
        rationale: "Activer une marge anti no-show (+5%) compense les absences sans surcharger la cuisine.",
        actionLabel: "Activer la marge +5%",
        actionType: "ENABLE_OVERBOOKING",
        payload: { restaurantId: r.id, percent: 5 },
      });
    }

    if (r.reviews.length >= 2) {
      proposals.push({
        id: `rev-${r.id}`,
        area: "COPY",
        title: `${r.reviews.length} avis ≤ 3/5 reçus récemment`,
        rationale: "Consultez les retours clients pour identifier un plat ou un temps d'attente problématique.",
        actionLabel: "Voir les avis",
        actionType: "REVIEW_COPY",
        payload: { restaurantId: r.id },
      });
    }

    if (proposals.length > 0) {
      await prisma.aiImprovementReport.create({
        data: {
          scope: "RESTAURANT",
          restaurantId: r.id,
          summary: `${r.name} : ${proposals.length} piste(s) d'amélioration détectée(s) sur les 7 derniers jours.`,
          frictions: { noSlots, noShows: r._count.reservations, lowReviews: r.reviews.length },
          proposals: proposals as unknown as Prisma.InputJsonValue,
        },
      });
      createdCount++;
    }
  }

  return createdCount;
}

/**
 * 3. Boucle principale d'auto-amélioration IA (Plateforme + Restaurants)
 */
export async function runAiSelfImprovementCycle(): Promise<SelfImproveCycleResult> {
  const since = subDays(new Date(), 7);

  const [aliasesCount, restaurantReportsCount, events] = await Promise.all([
    autoTuneSearchAliases(since),
    generateProactiveRestaurantReports(since),
    prisma.analyticsEvent.groupBy({
      by: ["eventType"],
      where: { createdAt: { gte: since } },
      _count: { id: true },
    }),
  ]);

  const counts = Object.fromEntries(events.map((e) => [e.eventType, e._count.id]));
  const abandoned = counts["RESERVATION_ABANDONED"] ?? 0;
  const noResults = counts["SEARCH_NO_RESULTS"] ?? 0;
  const validationErrors = counts["VALIDATION_ERROR"] ?? 0;
  const apiErrors = counts["API_ERROR"] ?? 0;
  const noSlots = counts["NO_SLOTS_AVAILABLE"] ?? 0;

  const proposals: ImprovementProposal[] = [];

  if (noResults > 0) {
    proposals.push({
      id: "search-aliases",
      area: "SEARCH",
      title: `${noResults} recherches sans résultat détectées`,
      rationale: `${aliasesCount} alias automatiques générés pour corriger les fautes de frappe et variantes locales.`,
      actionLabel: "Alias déjà activés",
      actionType: "CREATE_ALIAS",
    });
  }

  if (abandoned >= 5) {
    proposals.push({
      id: "checkout-drop",
      area: "FLOW",
      title: `${abandoned} abandons en cours de réservation`,
      rationale: "Simplifier la sélection du créneau ou pré-remplir le nombre de couverts par défaut réduit les abandons.",
      actionLabel: "Marquer comme traité",
      actionType: "REVIEW_COPY",
    });
  }

  if (validationErrors + apiErrors >= 5) {
    proposals.push({
      id: "form-errors",
      area: "FLOW",
      title: `${validationErrors + apiErrors} erreurs de saisie ou API relevées`,
      rationale: "Vérifier les messages d'erreur sur le format de téléphone (+213) et les créneaux expirés.",
      actionLabel: "Marquer comme traité",
      actionType: "REVIEW_COPY",
    });
  }

  if (noSlots >= 5) {
    proposals.push({
      id: "slot-saturation",
      area: "BUSINESS_RULE",
      title: `${noSlots} blocages sur créneaux complets`,
      rationale: "Proposer automatiquement le créneau libre le plus proche (+30 min) lorsque l'horaire choisi est plein.",
      actionLabel: "Marquer comme traité",
      actionType: "ADJUST_CAPACITY",
    });
  }

  const prompt = `Tu es l'architecte produit de GoResto. Résume en 2 phrases directes et factuelles les frictions des 7 derniers jours :
- Abandons réservation: ${abandoned}
- Recherches vides: ${noResults} (${aliasesCount} alias créés)
- Créneaux complets: ${noSlots}
- Erreurs validation/API: ${validationErrors + apiErrors}`;

  const llmSummary = await generateLlmDiagnostic(prompt);
  const summary =
    llmSummary ??
    `Bilan 7 jours : ${abandoned} abandons de réservation, ${noResults} recherches sans résultat (${aliasesCount} alias créés automatiquement), ${noSlots} créneaux saturés et ${validationErrors + apiErrors} erreurs techniques.`;

  const report = await prisma.aiImprovementReport.create({
    data: {
      scope: "PLATFORM",
      summary,
      frictions: counts as Prisma.InputJsonValue,
      proposals: proposals as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    aliasesCreatedOrUpdated: aliasesCount,
    restaurantReportsGenerated: restaurantReportsCount,
    platformReportId: report.id,
    topFrictionsCount: abandoned + noResults + validationErrors + apiErrors + noSlots,
  };
}
