/**
 * Détection des clients à réactiver (CRM anti-client perdu). Fonctions pures.
 */

export type CustomerSegment = "VIP" | "FIDELE" | "OCCASIONNEL";

export interface CustomerSnapshot {
  id: string;
  fullName: string;
  phone: string;
  totalVisits: number;
  totalSpentDZD: number;
  lastVisitAt: Date | null;
}

export interface ReactivationCandidate extends CustomerSnapshot {
  daysSinceLastVisit: number;
  segment: CustomerSegment;
  priorityScore: number;
}

export function computeSegment(totalVisits: number, totalSpentDZD: number): CustomerSegment {
  if (totalVisits >= 5 || totalSpentDZD >= 20000) return "VIP";
  if (totalVisits >= 2) return "FIDELE";
  return "OCCASIONNEL";
}

export function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Sélectionne les clients absents depuis au moins `inactiveDays` jours,
 * ayant au moins 2 visites ou un panier cumulé significatif, triés par priorité.
 */
export function selectReactivationCandidates(
  customers: CustomerSnapshot[],
  options: { now?: Date; inactiveDays?: number; minSpentDZD?: number } = {}
): ReactivationCandidate[] {
  const now = options.now ?? new Date();
  const inactiveDays = options.inactiveDays ?? 30;
  const minSpent = options.minSpentDZD ?? 5000;

  return customers
    .filter((c) => c.lastVisitAt !== null)
    .map((c) => {
      const days = daysBetween(c.lastVisitAt as Date, now);
      const segment = computeSegment(c.totalVisits, c.totalSpentDZD);
      // Priorité : valeur client pondérée, légèrement atténuée si l'absence est très longue
      const decay = days > 180 ? 0.5 : days > 90 ? 0.8 : 1;
      const priorityScore = Math.round(
        (c.totalSpentDZD + c.totalVisits * 1000) * decay
      );
      return { ...c, daysSinceLastVisit: days, segment, priorityScore };
    })
    .filter(
      (c) =>
        c.daysSinceLastVisit >= inactiveDays &&
        (c.totalVisits >= 2 || c.totalSpentDZD >= minSpent)
    )
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

export function buildReactivationMessage(params: {
  firstName: string;
  restaurantName: string;
  promoCode?: string | null;
  promoLabel?: string | null;
}): string {
  const promoPart = params.promoCode
    ? ` Pour votre retour, profitez de ${params.promoLabel ?? "notre offre"} avec le code ${params.promoCode}.`
    : "";
  return (
    `Salam ${params.firstName} ! Toute l'équipe de ${params.restaurantName} pense à vous, ` +
    `ça fait un moment qu'on ne vous a pas vu.${promoPart} Au plaisir de vous recevoir très vite !`
  );
}
