import { Prisma, ReservationStatus } from "@prisma/client";
import { normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { buildReservationDateTime } from "./reliability";

export type ReliabilityEvent =
  | "BOOKED"
  | "HONORED"
  | "NO_SHOW"
  | "LATE_CANCEL";

const LATE_CANCEL_THRESHOLD_MS = 2 * 60 * 60 * 1000;

export function clampReliabilityScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Récupère ou crée le profil de fiabilité global (indexé par téléphone E.164).
 */
export async function getOrCreateGuestProfileTx(
  tx: Prisma.TransactionClient,
  params: { phone: string; userId?: string | null }
) {
  const normalizedPhone = normalizeAlgerianPhone(params.phone);
  if (!normalizedPhone) {
    return null;
  }

  const existing = await tx.guestProfile.findUnique({
    where: { phone: normalizedPhone },
  });

  if (existing) {
    if (params.userId && !existing.userId) {
      return tx.guestProfile.update({
        where: { id: existing.id },
        data: { userId: params.userId },
      });
    }
    return existing;
  }

  return tx.guestProfile.create({
    data: {
      phone: normalizedPhone,
      userId: params.userId ?? null,
      reliabilityScore: 100,
    },
  });
}

/**
 * Applique la règle métier sur le score de fiabilité :
 * - HONORED (SEATED / COMPLETED) : +5 pts (plafonné à 100)
 * - NO_SHOW : -25 pts + incrémente noShowCount
 * - LATE_CANCEL (< 2h avant le service) : -10 pts + incrémente lateCancelCount
 */
export async function applyReliabilityEventTx(
  tx: Prisma.TransactionClient,
  params: {
    phone: string;
    userId?: string | null;
    event: ReliabilityEvent;
  }
) {
  const profile = await getOrCreateGuestProfileTx(tx, {
    phone: params.phone,
    userId: params.userId,
  });
  if (!profile) return null;

  let nextScore = profile.reliabilityScore;
  const data: Prisma.GuestProfileUpdateInput = {};

  switch (params.event) {
    case "BOOKED": {
      data.totalBookings = { increment: 1 };
      data.lastBookingAt = new Date();
      break;
    }
    case "HONORED": {
      nextScore = clampReliabilityScore(profile.reliabilityScore + 5);
      data.reliabilityScore = nextScore;
      data.completedBookings = { increment: 1 };
      break;
    }
    case "NO_SHOW": {
      nextScore = clampReliabilityScore(profile.reliabilityScore - 25);
      data.reliabilityScore = nextScore;
      data.noShowCount = { increment: 1 };
      break;
    }
    case "LATE_CANCEL": {
      nextScore = clampReliabilityScore(profile.reliabilityScore - 10);
      data.reliabilityScore = nextScore;
      data.lateCancelCount = { increment: 1 };
      break;
    }
  }

  return tx.guestProfile.update({
    where: { id: profile.id },
    data,
  });
}

/**
 * Vérifie si une annulation intervient moins de 2 heures avant l'heure du service.
 */
export function isWithinTwoHoursOfService(
  date: Date,
  time: string,
  cancelledAt: Date = new Date()
): boolean {
  const serviceTime = buildReservationDateTime(date, time);
  return serviceTime.getTime() - cancelledAt.getTime() < LATE_CANCEL_THRESHOLD_MS;
}

/**
 * Évalue la règle d'auto-confirmation anti-no-show du restaurant :
 * "Confirmation WhatsApp/Telegram manuelle ou appel requis si score < 60 ou groupe >= 6 personnes".
 */
export function evaluateAutoConfirmRule(
  restaurant: {
    isAutoConfirm: boolean;
    manualConfirmRuleEnabled: boolean;
    manualConfirmScoreThreshold: number;
    manualConfirmCoversThreshold: number;
  },
  guestReliabilityScore: number,
  covers: number
): {
  status: ReservationStatus;
  requiresManualConfirm: boolean;
  reason?: string;
} {
  if (!restaurant.isAutoConfirm) {
    return {
      status: ReservationStatus.PENDING,
      requiresManualConfirm: false,
    };
  }

  if (restaurant.manualConfirmRuleEnabled) {
    const lowScore =
      guestReliabilityScore < restaurant.manualConfirmScoreThreshold;
    const largeGroup = covers >= restaurant.manualConfirmCoversThreshold;

    if (lowScore || largeGroup) {
      const reasons: string[] = [];
      if (lowScore) {
        reasons.push(
          `Score fiabilité (${guestReliabilityScore}/100 < ${restaurant.manualConfirmScoreThreshold})`
        );
      }
      if (largeGroup) {
        reasons.push(
          `Grand groupe (${covers} pers. >= ${restaurant.manualConfirmCoversThreshold})`
        );
      }
      return {
        status: ReservationStatus.PENDING,
        requiresManualConfirm: true,
        reason: reasons.join(" · "),
      };
    }
  }

  return {
    status: ReservationStatus.CONFIRMED,
    requiresManualConfirm: false,
  };
}
