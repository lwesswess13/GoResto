import prisma from "@/lib/prisma";
import { ReservationStatus } from "@prisma/client";
import { ACTIVE_OCCUPYING_STATUSES } from "./reservation-state-machine";
import { timeToMinutes } from "@/modules/reservations/availability";

export interface EngineServiceRule {
  id: string;
  name: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotIntervalMinutes: number;
  defaultDurationMinutes: number;
  largePartyDurationMinutes: number;
  maxCoversPerSlot: number;
  maxPartySizeOnline: number;
  minLeadTimeMinutes: number;
  isClosedManually: boolean;
}

export interface EngineTable {
  id: string;
  name: string;
  minCovers: number;
  maxCovers: number;
  isActive: boolean;
  isOnlineBookable: boolean;
  combinableWith: string[];
}

export interface EngineExistingReservation {
  id: string;
  status: ReservationStatus;
  startsAt: Date;
  endsAt: Date;
  covers: number;
  assignedTableIds: string[];
}

export interface TableAllocationHint {
  tableIds: string[];
  tableNames: string[];
  totalSeats: number;
  isCombined: boolean;
}

export interface AvailableSlotResult {
  time: string;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  available: boolean;
  remainingCovers: number;
  allocationHint: TableAllocationHint | null;
  reason?: "CAPACITY_FULL" | "NO_TABLE_FIT" | "TOO_LARGE_ONLINE";
}

function minutesToHHmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function buildSlotDateTime(date: Date, timeHHmm: string): Date {
  const [h, m] = timeHHmm.split(":").map(Number);
  const dt = new Date(date);
  dt.setHours(h || 0, m || 0, 0, 0);
  return dt;
}

/**
 * Algorithme d'allocation optimale de tables :
 * 1. Cherche la plus petite table individuelle libre pouvant accueillir `partySize`
 *    (évite de gaspiller une table de 6 pour 2 couverts).
 * 2. À défaut, cherche la plus petite combinaison valide de tables adjacentes libres (`combinableWith`).
 */
export function allocateOptimalTables(
  freeTables: EngineTable[],
  partySize: number
): TableAllocationHint | null {
  if (partySize <= 0 || freeTables.length === 0) return null;

  // 1. Table unique optimale (plus petite capacité qui convient)
  const singleCandidates = freeTables
    .filter((t) => partySize >= t.minCovers && partySize <= t.maxCovers)
    .sort((a, b) => {
      const wasteDiff = a.maxCovers - partySize - (b.maxCovers - partySize);
      if (wasteDiff !== 0) return wasteDiff;
      return a.name.localeCompare(b.name);
    });

  if (singleCandidates.length > 0) {
    const chosen = singleCandidates[0];
    return {
      tableIds: [chosen.id],
      tableNames: [chosen.name],
      totalSeats: chosen.maxCovers,
      isCombined: false,
    };
  }

  // 2. Combinaison de tables adjacentes libres via graphe `combinableWith`
  const tableById = new Map(freeTables.map((t) => [t.id, t]));
  const maxGroupSize = 4;
  let bestCombo: { tables: EngineTable[]; totalSeats: number } | null = null;

  const isBetterCombo = (
    candidate: EngineTable[],
    totalSeats: number,
    currentBest: { tables: EngineTable[]; totalSeats: number } | null
  ): boolean => {
    if (!currentBest) return true;
    if (candidate.length !== currentBest.tables.length) {
      return candidate.length < currentBest.tables.length;
    }
    return totalSeats < currentBest.totalSeats;
  };

  const dfs = (current: EngineTable[], currentSeats: number, visitedIds: Set<string>) => {
    if (currentSeats >= partySize && current.length >= 2) {
      if (isBetterCombo(current, currentSeats, bestCombo)) {
        bestCombo = { tables: [...current], totalSeats: currentSeats };
      }
      return;
    }
    if (current.length >= maxGroupSize) return;

    // Voisins libres combinables avec au moins une table du groupe courant
    const neighborIds = new Set<string>();
    for (const t of current) {
      for (const adjId of t.combinableWith) {
        if (!visitedIds.has(adjId) && tableById.has(adjId)) {
          neighborIds.add(adjId);
        }
      }
    }

    for (const nextId of neighborIds) {
      const nextTable = tableById.get(nextId)!;
      visitedIds.add(nextId);
      current.push(nextTable);
      dfs(current, currentSeats + nextTable.maxCovers, visitedIds);
      current.pop();
      visitedIds.delete(nextId);
    }
  };

  for (const seed of freeTables) {
    if (seed.combinableWith.length === 0) continue;
    const visited = new Set<string>([seed.id]);
    dfs([seed], seed.maxCovers, visited);
  }

  if (bestCombo) {
    const chosenCombo = bestCombo as { tables: EngineTable[]; totalSeats: number };
    return {
      tableIds: chosenCombo.tables.map((t) => t.id),
      tableNames: chosenCombo.tables.map((t) => t.name),
      totalSeats: chosenCombo.totalSeats,
      isCombined: true,
    };
  }

  return null;
}

/**
 * Fonction pure de calcul des créneaux disponibles, capacité & allocation optimale.
 */
export function computeAvailableSlotsPure(params: {
  date: Date;
  partySize: number;
  rules: EngineServiceRule[];
  tables: EngineTable[];
  existingReservations: EngineExistingReservation[];
  now?: Date;
  onlineOnly?: boolean;
}): AvailableSlotResult[] {
  const {
    date,
    partySize,
    rules,
    tables,
    existingReservations,
    now = new Date(),
    onlineOnly = true,
  } = params;

  if (partySize <= 0) return [];

  const dayOfWeek = date.getDay();
  const activeRules = rules
    .filter((r) => r.dayOfWeek === dayOfWeek && !r.isClosedManually)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  if (activeRules.length === 0) return [];

  const bookableTables = tables.filter(
    (t) => t.isActive && (!onlineOnly || t.isOnlineBookable)
  );
  const occupyingReservations = existingReservations.filter((r) =>
    ACTIVE_OCCUPYING_STATUSES.includes(r.status)
  );

  const results: AvailableSlotResult[] = [];
  const seenTimes = new Set<string>();

  for (const rule of activeRules) {
    const startMin = timeToMinutes(rule.startTime);
    const endMin = timeToMinutes(rule.endTime);
    const interval = Math.max(5, rule.slotIntervalMinutes || 15);
    const durationMinutes =
      partySize >= 5
        ? rule.largePartyDurationMinutes || 120
        : rule.defaultDurationMinutes || 90;
    const minLeadMs = (rule.minLeadTimeMinutes || 0) * 60_000;

    for (let m = startMin; m <= endMin; m += interval) {
      const time = minutesToHHmm(m);
      if (seenTimes.has(time)) continue;

      const slotStart = buildSlotDateTime(date, time);
      if (onlineOnly && slotStart.getTime() < now.getTime() + minLeadMs) {
        continue;
      }

      seenTimes.add(time);
      const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60_000);

      if (onlineOnly && partySize > rule.maxPartySizeOnline) {
        results.push({
          time,
          startsAt: slotStart,
          endsAt: slotEnd,
          durationMinutes,
          available: false,
          remainingCovers: 0,
          allocationHint: null,
          reason: "TOO_LARGE_ONLINE",
        });
        continue;
      }

      const overlapping = occupyingReservations.filter(
        (res) => res.startsAt < slotEnd && res.endsAt > slotStart
      );

      const occupiedCovers = overlapping.reduce((sum, r) => sum + r.covers, 0);
      const remainingCovers = Math.max(0, rule.maxCoversPerSlot - occupiedCovers);

      if (remainingCovers < partySize) {
        results.push({
          time,
          startsAt: slotStart,
          endsAt: slotEnd,
          durationMinutes,
          available: false,
          remainingCovers,
          allocationHint: null,
          reason: "CAPACITY_FULL",
        });
        continue;
      }

      const occupiedTableIds = new Set<string>();
      for (const res of overlapping) {
        for (const tid of res.assignedTableIds) {
          occupiedTableIds.add(tid);
        }
      }

      const freeTables = bookableTables.filter((t) => !occupiedTableIds.has(t.id));
      const allocationHint = allocateOptimalTables(freeTables, partySize);

      results.push({
        time,
        startsAt: slotStart,
        endsAt: slotEnd,
        durationMinutes,
        available: allocationHint !== null,
        remainingCovers,
        allocationHint,
        reason: allocationHint ? undefined : "NO_TABLE_FIT",
      });
    }
  }

  return results;
}

/**
 * Service serveur : calcule les créneaux disponibles en temps réel depuis PostgreSQL.
 */
export async function getAvailableSlots(
  restaurantId: string,
  date: Date,
  partySize: number,
  options?: { onlineOnly?: boolean; now?: Date }
): Promise<AvailableSlotResult[]> {
  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setHours(23, 59, 59, 999);

  const [restaurant, rules, tables, reservations] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        status: true,
        defaultCapacity: true,
        avgMealMinutes: true,
        minNoticeMinutes: true,
        hours: { where: { dayOfWeek: date.getDay() } },
      },
    }),
    prisma.serviceSlotRule.findMany({
      where: { restaurantId, dayOfWeek: date.getDay() },
    }),
    prisma.diningTable.findMany({
      where: { restaurantId, isActive: true },
      select: {
        id: true,
        name: true,
        minCovers: true,
        maxCovers: true,
        isActive: true,
        isOnlineBookable: true,
        combinableWith: true,
      },
    }),
    prisma.reservation.findMany({
      where: {
        restaurantId,
        status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
        OR: [
          { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
          { date: { gte: dayStart, lte: dayEnd }, startsAt: null },
        ],
      },
      include: {
        assignedTables: { select: { tableId: true } },
      },
    }),
  ]);

  if (!restaurant || restaurant.status !== "ACTIVE") {
    return [];
  }

  // Fallback sur RestaurantHour si le restaurant n'a pas encore configuré ServiceSlotRule
  let effectiveRules: EngineServiceRule[] = rules;
  if (effectiveRules.length === 0 && restaurant.hours.length > 0) {
    const h = restaurant.hours[0];
    if (!h.isClosed) {
      const fallbackRules: EngineServiceRule[] = [];
      if (h.lunchOpen && h.lunchClose) {
        fallbackRules.push({
          id: "fallback-lunch",
          name: "Déjeuner",
          dayOfWeek: date.getDay(),
          startTime: h.lunchOpen,
          endTime: h.lunchClose,
          slotIntervalMinutes: 30,
          defaultDurationMinutes: restaurant.avgMealMinutes || 90,
          largePartyDurationMinutes: Math.max(120, restaurant.avgMealMinutes || 90),
          maxCoversPerSlot: restaurant.defaultCapacity || 40,
          maxPartySizeOnline: 8,
          minLeadTimeMinutes: restaurant.minNoticeMinutes || 30,
          isClosedManually: false,
        });
      }
      if (h.dinnerOpen && h.dinnerClose) {
        fallbackRules.push({
          id: "fallback-dinner",
          name: "Dîner",
          dayOfWeek: date.getDay(),
          startTime: h.dinnerOpen,
          endTime: h.dinnerClose,
          slotIntervalMinutes: 30,
          defaultDurationMinutes: restaurant.avgMealMinutes || 90,
          largePartyDurationMinutes: Math.max(120, restaurant.avgMealMinutes || 90),
          maxCoversPerSlot: restaurant.defaultCapacity || 40,
          maxPartySizeOnline: 8,
          minLeadTimeMinutes: restaurant.minNoticeMinutes || 30,
          isClosedManually: false,
        });
      }
      effectiveRules = fallbackRules;
    }
  }

  const mappedReservations: EngineExistingReservation[] = reservations.map((r) => {
    const duration =
      r.covers >= 5
        ? Math.max(120, restaurant.avgMealMinutes || 90)
        : restaurant.avgMealMinutes || 90;
    const startsAt = r.startsAt ?? buildSlotDateTime(r.date, r.time);
    const endsAt =
      r.endsAt ?? new Date(startsAt.getTime() + duration * 60_000);
    const assignedTableIds =
      r.assignedTables.length > 0
        ? r.assignedTables.map((at) => at.tableId)
        : r.tableId
          ? [r.tableId]
          : [];

    return {
      id: r.id,
      status: r.status,
      startsAt,
      endsAt,
      covers: r.covers,
      assignedTableIds,
    };
  });

  return computeAvailableSlotsPure({
    date,
    partySize,
    rules: effectiveRules,
    tables,
    existingReservations: mappedReservations,
    now: options?.now,
    onlineOnly: options?.onlineOnly ?? true,
  });
}
