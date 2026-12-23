import { ReservationStatus } from "@prisma/client";

export type ReliabilityTier = "GREEN" | "AMBER" | "RED_ALERT";

export interface HistoricalReservationRecord {
  id: string;
  status: ReservationStatus;
  date: Date;
  time: string;
  cancelledAt: Date | null;
  updatedAt: Date;
}

export interface ReliabilityProfile {
  score: number;
  tier: ReliabilityTier;
  isNewCustomer: boolean;
  honoredCount: number;
  noShowCount: number;
  lateCancelCount: number;
  earlyCancelCount: number;
  totalEvaluated: number;
  labelFr: string;
  labelAr: string;
  detailFr: string;
  detailAr: string;
}

export interface SmartOverbookingHistoryRow {
  time: string;
  status: ReservationStatus;
  covers: number;
  date: Date;
  cancelledAt: Date | null;
  updatedAt: Date;
  billAmountDZD: number | null;
}

export interface CriticalSlotRecommendation {
  time: string;
  totalBookings: number;
  noShowCount: number;
  lateCancelCount: number;
  noShowRatePercent: number;
  recommendedMarginPercent: number;
  extraCoversRecommended: number;
}

export interface SmartOverbookingReport {
  totalEvaluatedBookings: number;
  totalNoShows: number;
  totalLateCancels: number;
  overallNoShowRatePercent: number;
  recommendedMarginPercent: number;
  extraCoversRecommended: number;
  estimatedRecoveredRevenueDZD: number;
  criticalSlots: CriticalSlotRecommendation[];
}

const LATE_CANCELLATION_THRESHOLD_MS = 2 * 60 * 60 * 1000; // 2 heures avant le créneau
const DEFAULT_AVG_TICKET_PER_COVER_DZD = 2500;

/**
 * Construit la date/heure exacte du créneau de réservation à partir de `date` et `time` ("HH:mm").
 */
export function buildReservationDateTime(date: Date, time: string): Date {
  const [hoursStr, minutesStr] = time.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  const dt = new Date(date);
  if (Number.isFinite(hours) && Number.isFinite(minutes)) {
    dt.setHours(hours, minutes, 0, 0);
  }
  return dt;
}

/**
 * Détermine si une annulation client est tardive (< 2h avant l'heure prévue).
 */
export function isLateCancellation(
  record: Pick<
    HistoricalReservationRecord,
    "status" | "date" | "time" | "cancelledAt" | "updatedAt"
  >
): boolean {
  if (record.status !== "CANCELLED_BY_CUSTOMER") {
    return false;
  }
  const scheduledAt = buildReservationDateTime(record.date, record.time);
  const effectiveCancelTime = record.cancelledAt ?? record.updatedAt;
  const diffMs = scheduledAt.getTime() - effectiveCancelTime.getTime();
  return diffMs < LATE_CANCELLATION_THRESHOLD_MS;
}

/**
 * Calcule le GoResto Reliability Score d'un client à partir de son historique de réservations.
 * - Vert (GREEN) : Client VIP / Assidu (100% honoré, au moins 1 visite honorée, 0 no-show, 0 annulation tardive)
 * - Ambre (AMBER) : Nouveau client ou 1 annulation (sans no-show)
 * - Rouge clignotant (RED_ALERT) : Alerte Risque Élevé (antécédent de no-show ou >= 2 annulations tardives)
 */
export function computeCustomerReliabilityScore(
  history: HistoricalReservationRecord[]
): ReliabilityProfile {
  let honoredCount = 0;
  let noShowCount = 0;
  let lateCancelCount = 0;
  let earlyCancelCount = 0;

  for (const item of history) {
    if (item.status === "COMPLETED" || item.status === "SEATED") {
      honoredCount += 1;
    } else if (item.status === "NO_SHOW") {
      noShowCount += 1;
    } else if (item.status === "CANCELLED_BY_CUSTOMER") {
      if (isLateCancellation(item)) {
        lateCancelCount += 1;
      } else {
        earlyCancelCount += 1;
      }
    }
  }

  const totalEvaluated = honoredCount + noShowCount + lateCancelCount + earlyCancelCount;
  const weightedDenominator = honoredCount + noShowCount * 2 + lateCancelCount;

  // Cas 1 : Nouveau client (aucun historique passé évalué)
  if (totalEvaluated === 0) {
    return {
      score: 75,
      tier: "AMBER",
      isNewCustomer: true,
      honoredCount: 0,
      noShowCount: 0,
      lateCancelCount: 0,
      earlyCancelCount: 0,
      totalEvaluated: 0,
      labelFr: "Nouveau client",
      labelAr: "زبون جديد",
      detailFr: "Aucun historique précédent sur GoResto",
      detailAr: "لا يوجد سجل سابق على GoResto",
    };
  }

  // Calcul du score d'assiduité (0 à 100)
  let score: number;
  if (weightedDenominator === 0) {
    // Uniquement des annulations anticipées (>= 2h)
    score = 70;
  } else {
    score = Math.round((honoredCount / weightedDenominator) * 100);
    // Légère pénalité si plusieurs annulations anticipées sans visite honorée
    if (earlyCancelCount > 0 && honoredCount === 0) {
      score = Math.min(score, 65);
    }
  }

  // Cas 2 : Rouge clignotant (Alerte Risque Élevé)
  if (noShowCount >= 1 || lateCancelCount >= 2) {
    const reasonsFr: string[] = [];
    const reasonsAr: string[] = [];
    if (noShowCount > 0) {
      reasonsFr.push(`${noShowCount} no-show${noShowCount > 1 ? "s" : ""}`);
      reasonsAr.push(`${noShowCount} غياب`);
    }
    if (lateCancelCount > 0) {
      reasonsFr.push(`${lateCancelCount} annulation${lateCancelCount > 1 ? "s" : ""} tardive${lateCancelCount > 1 ? "s" : ""} (<2h)`);
      reasonsAr.push(`${lateCancelCount} إلغاء متأخر`);
    }

    return {
      score: Math.max(0, Math.min(score, 45)),
      tier: "RED_ALERT",
      isNewCustomer: false,
      honoredCount,
      noShowCount,
      lateCancelCount,
      earlyCancelCount,
      totalEvaluated,
      labelFr: `Risque élevé • ${score}%`,
      labelAr: `خطر مرتفع • ${score}%`,
      detailFr: `${reasonsFr.join(" • ")} (${honoredCount} honorée${honoredCount > 1 ? "s" : ""})`,
      detailAr: `${reasonsAr.join(" • ")} (${honoredCount} حضور)`,
    };
  }

  // Cas 3 : Vert (Client VIP / Assidu : 100% honoré, 0 no-show, 0 annulation tardive, 0 annulation)
  if (honoredCount >= 1 && noShowCount === 0 && lateCancelCount === 0 && earlyCancelCount === 0) {
    return {
      score: 100,
      tier: "GREEN",
      isNewCustomer: false,
      honoredCount,
      noShowCount: 0,
      lateCancelCount: 0,
      earlyCancelCount: 0,
      totalEvaluated,
      labelFr: honoredCount >= 3 ? "VIP Assidu • 100%" : "Client fiable • 100%",
      labelAr: honoredCount >= 3 ? "زبون مميز • 100%" : "زبون موثوق • 100%",
      detailFr: `${honoredCount} réservation${honoredCount > 1 ? "s" : ""} honorée${honoredCount > 1 ? "s" : ""} sur ${honoredCount}`,
      detailAr: `${honoredCount} حجز مؤكد من أصل ${honoredCount}`,
    };
  }

  // Cas 4 : Ambre (1 annulation tardive ou annulation anticipée sans no-show)
  return {
    score: Math.max(55, Math.min(score, 90)),
    tier: "AMBER",
    isNewCustomer: false,
    honoredCount,
    noShowCount,
    lateCancelCount,
    earlyCancelCount,
    totalEvaluated,
    labelFr: lateCancelCount === 1 ? `Vigilance • ${score}%` : `Fiabilité modérée • ${score}%`,
    labelAr: lateCancelCount === 1 ? `انتباه • ${score}%` : `موثوقية متوسطة • ${score}%`,
    detailFr: `${honoredCount} honorée${honoredCount > 1 ? "s" : ""} • ${lateCancelCount + earlyCancelCount} annulation${lateCancelCount + earlyCancelCount > 1 ? "s" : ""}`,
    detailAr: `${honoredCount} حضور • ${lateCancelCount + earlyCancelCount} إلغاء`,
  };
}

/**
 * Calcule la recommandation de marge de surréservation (+5% à +10%) selon le taux de no-show observé.
 */
export function resolveOverbookingMarginPercent(
  noShowRatePercent: number,
  maxAllowedPercent = 10
): number {
  const cappedMax = Math.max(5, Math.min(10, Math.round(maxAllowedPercent)));
  if (noShowRatePercent < 3) return 0;
  if (noShowRatePercent < 8) return Math.min(5, cappedMax);
  if (noShowRatePercent < 14) return Math.min(8, cappedMax);
  return cappedMax;
}

/**
 * Analyse l'historique d'un établissement pour générer les recommandations de Surréservation Sécurisée (Smart Overbooking).
 */
export function computeSmartOverbookingRecommendation(params: {
  history: SmartOverbookingHistoryRow[];
  capacity: number;
  maxAllowedPercent?: number;
}): SmartOverbookingReport {
  const { history, capacity, maxAllowedPercent = 10 } = params;

  const resolvedRows = history.filter(
    (r) =>
      r.status === "COMPLETED" ||
      r.status === "SEATED" ||
      r.status === "NO_SHOW" ||
      r.status === "CANCELLED_BY_CUSTOMER"
  );

  let totalNoShows = 0;
  let totalLateCancels = 0;
  let totalLostCovers = 0;
  let billSum = 0;
  let billCount = 0;

  const slotMap = new Map<
    string,
    { total: number; noShows: number; lateCancels: number }
  >();

  for (const row of resolvedRows) {
    const isNoShow = row.status === "NO_SHOW";
    const isLate = isLateCancellation(row);

    if (isNoShow) {
      totalNoShows += 1;
      totalLostCovers += row.covers;
    } else if (isLate) {
      totalLateCancels += 1;
      totalLostCovers += Math.round(row.covers * 0.5);
    }

    if (row.status === "COMPLETED" && row.billAmountDZD && row.billAmountDZD > 0 && row.covers > 0) {
      billSum += row.billAmountDZD / row.covers;
      billCount += 1;
    }

    const current = slotMap.get(row.time) ?? { total: 0, noShows: 0, lateCancels: 0 };
    current.total += 1;
    if (isNoShow) current.noShows += 1;
    if (isLate) current.lateCancels += 1;
    slotMap.set(row.time, current);
  }

  const totalEvaluatedBookings = resolvedRows.length;
  const effectiveNoShowEquivalent = totalNoShows + totalLateCancels * 0.5;
  const overallNoShowRatePercent =
    totalEvaluatedBookings > 0
      ? Number(((effectiveNoShowEquivalent / totalEvaluatedBookings) * 100).toFixed(1))
      : 0;

  const recommendedMarginPercent = resolveOverbookingMarginPercent(
    overallNoShowRatePercent,
    maxAllowedPercent
  );

  const safeCapacity = Math.max(1, capacity);
  const extraCoversRecommended =
    recommendedMarginPercent > 0
      ? Math.max(1, Math.round((safeCapacity * recommendedMarginPercent) / 100))
      : 0;

  const avgTicketPerCoverDZD =
    billCount > 0 ? Math.round(billSum / billCount) : DEFAULT_AVG_TICKET_PER_COVER_DZD;

  // Estimation mensuelle du CA récupérable grâce à la surréservation sécurisée
  const monthlyRecoveredCovers =
    recommendedMarginPercent > 0
      ? Math.max(extraCoversRecommended * 4, Math.round(totalLostCovers * (recommendedMarginPercent / 100) * 3))
      : 0;
  const estimatedRecoveredRevenueDZD = monthlyRecoveredCovers * avgTicketPerCoverDZD;

  const criticalSlots: CriticalSlotRecommendation[] = Array.from(slotMap.entries())
    .map(([time, stats]) => {
      const slotRate =
        stats.total > 0
          ? Number((((stats.noShows + stats.lateCancels * 0.5) / stats.total) * 100).toFixed(1))
          : 0;
      const slotMargin = resolveOverbookingMarginPercent(slotRate, maxAllowedPercent);
      const slotExtraCovers =
        slotMargin > 0 ? Math.max(1, Math.round((safeCapacity * slotMargin) / 100)) : 0;

      return {
        time,
        totalBookings: stats.total,
        noShowCount: stats.noShows,
        lateCancelCount: stats.lateCancels,
        noShowRatePercent: slotRate,
        recommendedMarginPercent: slotMargin,
        extraCoversRecommended: slotExtraCovers,
      };
    })
    .filter((s) => s.totalBookings >= 2 && (s.noShowCount > 0 || s.lateCancelCount > 0))
    .sort((a, b) => b.noShowRatePercent - a.noShowRatePercent || b.totalBookings - a.totalBookings)
    .slice(0, 6);

  return {
    totalEvaluatedBookings,
    totalNoShows,
    totalLateCancels,
    overallNoShowRatePercent,
    recommendedMarginPercent,
    extraCoversRecommended,
    estimatedRecoveredRevenueDZD,
    criticalSlots,
  };
}
