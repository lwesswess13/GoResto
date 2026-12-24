import prisma from "@/lib/prisma";
import { parseISO } from "date-fns";
import { computeSmartOverbookingRecommendation } from "./reliability";

export interface TimeSlotAvailability {
  time: string;
  available: boolean;
  reason?: "CLOSED" | "TABLES_FULL" | "PAST";
  remainingTablesCount: number;
  smartOverbookingApplied?: boolean;
}

// Convertit une heure "HH:mm" en minutes depuis minuit (ex: "20:30" -> 1230)
export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export async function getDayAvailabilitySlots(
  restaurantId: string,
  dateStr: string, // Format YYYY-MM-DD
  covers: number
): Promise<{ slots: TimeSlotAvailability[]; blockDurationMinutes: number }> {
  // 1. Récupération des paramètres du restaurant et de ses tables
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: {
      tables: {
        where: { isActive: true },
      },
      hours: true,
      closures: true,
    },
  });

  if (!restaurant || restaurant.status !== "ACTIVE") {
    return { slots: [], blockDurationMinutes: 90 };
  }

  const blockDuration = restaurant.avgMealMinutes || 90; // Durée de blocage choisie par le restaurateur
  const targetDate = parseISO(dateStr);
  const dayOfWeek = targetDate.getDay(); // 0 = Dimanche, 1 = Lundi, etc.

  // Vérification de fermeture exceptionnelle
  const isClosedDay = restaurant.closures.some((c) => {
    return targetDate >= c.startDate && targetDate <= c.endDate;
  });

  const hoursConfig = restaurant.hours.find((h) => h.dayOfWeek === dayOfWeek);

  // 2. Tables physiques capables d'accueillir ce nombre de couverts
  const compatibleTables = restaurant.tables.filter(
    (t) => covers >= t.minCovers && covers <= t.maxCovers
  );

  // Définition de la grille de créneaux standards
  const allCandidateSlots = [
    "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
    "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"
  ];

  // 3. Récupération de toutes les réservations actives de la journée
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  const dayReservations = await prisma.reservation.findMany({
    where: {
      restaurantId,
      date: { gte: startOfDay, lte: endOfDay },
      status: {
        in: ["CONFIRMED", "SEATED", "PENDING"],
      },
    },
    select: {
      id: true,
      time: true,
      tableId: true,
      covers: true,
    },
  });

  // 3b. Calcul de la marge Smart Overbooking si activée sur l'établissement
  let overbookingMarginBySlot = new Map<string, number>();
  let globalOverbookingMargin = 0;

  if (restaurant.smartOverbookingEnabled) {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const historicalRows = await prisma.reservation.findMany({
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
    });

    const report = computeSmartOverbookingRecommendation({
      history: historicalRows,
      capacity: restaurant.defaultCapacity,
      maxAllowedPercent: restaurant.smartOverbookingMaxPercent,
    });

    globalOverbookingMargin = report.recommendedMarginPercent;
    overbookingMarginBySlot = new Map(
      report.criticalSlots.map((s) => [s.time, s.recommendedMarginPercent])
    );
  }

  // 4. Évaluation de la disponibilité créneau par créneau
  const computedSlots: TimeSlotAvailability[] = allCandidateSlots.map((slotTime) => {
    const slotStartMin = timeToMinutes(slotTime);
    const slotEndMin = slotStartMin + blockDuration;

    // Vérifier si le créneau rentre dans les heures de service du jour
    if (isClosedDay || !hoursConfig || hoursConfig.isClosed) {
      return { time: slotTime, available: false, reason: "CLOSED", remainingTablesCount: 0 };
    }

    let isWithinOpenHours = false;
    if (hoursConfig.lunchOpen && hoursConfig.lunchClose) {
      const lunchOpen = timeToMinutes(hoursConfig.lunchOpen);
      const lunchClose = timeToMinutes(hoursConfig.lunchClose);
      if (slotStartMin >= lunchOpen && slotStartMin < lunchClose) {
        isWithinOpenHours = true;
      }
    }

    if (hoursConfig.dinnerOpen && hoursConfig.dinnerClose) {
      const dinnerOpen = timeToMinutes(hoursConfig.dinnerOpen);
      const dinnerClose = timeToMinutes(hoursConfig.dinnerClose);
      if (slotStartMin >= dinnerOpen && slotStartMin < dinnerClose) {
        isWithinOpenHours = true;
      }
    }

    if (!isWithinOpenHours) {
      return { time: slotTime, available: false, reason: "CLOSED", remainingTablesCount: 0 };
    }

    // Si le restaurant gère des tables physiques configurées
    if (compatibleTables.length > 0) {
      // Trouver les tables occupées pendant [slotStartMin, slotEndMin]
      const occupiedTableIds = new Set<string>();

      for (const res of dayReservations) {
        const resStartMin = timeToMinutes(res.time);
        const resEndMin = resStartMin + blockDuration;

        // Condition de chevauchement temporel
        const overlaps = slotStartMin < resEndMin && slotEndMin > resStartMin;

        if (overlaps && res.tableId) {
          occupiedTableIds.add(res.tableId);
        }
      }

      // Nombre de tables compatibles restantes non occupées
      const freeTables = compatibleTables.filter((t) => !occupiedTableIds.has(t.id));

      // Surréservation Sécurisée : autoriser 1 table tampon supplémentaire sur créneau critique si marge >= 5%
      const slotMargin = overbookingMarginBySlot.get(slotTime) ?? globalOverbookingMargin;
      const extraTableBuffer =
        restaurant.smartOverbookingEnabled && slotMargin >= 5 && compatibleTables.length >= 4
          ? Math.max(1, Math.floor((compatibleTables.length * slotMargin) / 100))
          : 0;

      const unassignedOverlappingCount = dayReservations.filter((res) => {
        if (res.tableId) return false;
        const resStartMin = timeToMinutes(res.time);
        const resEndMin = resStartMin + blockDuration;
        return slotStartMin < resEndMin && slotEndMin > resStartMin;
      }).length;

      const effectiveRemaining = Math.max(
        0,
        freeTables.length + extraTableBuffer - unassignedOverlappingCount
      );

      return {
        time: slotTime,
        available: effectiveRemaining > 0,
        reason: effectiveRemaining === 0 ? "TABLES_FULL" : undefined,
        remainingTablesCount: effectiveRemaining,
        smartOverbookingApplied: freeTables.length === 0 && effectiveRemaining > 0,
      };
    }

    // Mode capacité globale si aucune table individuelle n'a été créée
    const currentGuestsOnSlot = dayReservations
      .filter((r) => {
        const rStart = timeToMinutes(r.time);
        const rEnd = rStart + blockDuration;
        return slotStartMin < rEnd && slotEndMin > rStart;
      })
      .reduce((sum, r) => sum + r.covers, 0);

    const slotMargin = overbookingMarginBySlot.get(slotTime) ?? globalOverbookingMargin;
    const effectiveCapacity = restaurant.smartOverbookingEnabled
      ? Math.round(restaurant.defaultCapacity * (1 + slotMargin / 100))
      : restaurant.defaultCapacity;

    const isAvailable = currentGuestsOnSlot + covers <= effectiveCapacity;

    return {
      time: slotTime,
      available: isAvailable,
      reason: isAvailable ? undefined : "TABLES_FULL",
      remainingTablesCount: isAvailable ? 1 : 0,
      smartOverbookingApplied:
        restaurant.smartOverbookingEnabled &&
        currentGuestsOnSlot + covers > restaurant.defaultCapacity &&
        isAvailable,
    };
  });

  return {
    slots: computedSlots,
    blockDurationMinutes: blockDuration,
  };
}
