import test from "node:test";
import assert from "node:assert/strict";
import {
  assertValidReservationTransition,
  canTransitionReservationStatus,
  InvalidStateTransitionError,
} from "@/lib/reservation-state-machine";
import {
  allocateOptimalTables,
  computeAvailableSlotsPure,
  EngineServiceRule,
  EngineTable,
} from "@/lib/availability-engine";

test("Machine à états : autorise les transitions valides et bloque les sauts illégaux", () => {
  assert.equal(canTransitionReservationStatus("PENDING", "CONFIRMED"), true);
  assert.equal(canTransitionReservationStatus("CONFIRMED", "SEATED"), true);
  assert.equal(canTransitionReservationStatus("SEATED", "COMPLETED"), true);
  assert.equal(canTransitionReservationStatus("CONFIRMED", "NO_SHOW"), true);

  assert.throws(
    () => assertValidReservationTransition("PENDING", "SEATED"),
    InvalidStateTransitionError
  );
  assert.throws(
    () => assertValidReservationTransition("COMPLETED", "SEATED"),
    InvalidStateTransitionError
  );
  assert.throws(
    () => assertValidReservationTransition("NO_SHOW", "CONFIRMED"),
    InvalidStateTransitionError
  );
});

test("allocateOptimalTables choisit la plus petite table adaptée puis combine des tables adjacentes", () => {
  const tables: EngineTable[] = [
    {
      id: "t6",
      name: "T6",
      minCovers: 2,
      maxCovers: 6,
      isActive: true,
      isOnlineBookable: true,
      combinableWith: [],
    },
    {
      id: "t2",
      name: "T2",
      minCovers: 1,
      maxCovers: 2,
      isActive: true,
      isOnlineBookable: true,
      combinableWith: [],
    },
    {
      id: "t4a",
      name: "T4-A",
      minCovers: 2,
      maxCovers: 4,
      isActive: true,
      isOnlineBookable: true,
      combinableWith: ["t4b"],
    },
    {
      id: "t4b",
      name: "T4-B",
      minCovers: 2,
      maxCovers: 4,
      isActive: true,
      isOnlineBookable: true,
      combinableWith: ["t4a"],
    },
  ];

  // Pour 2 personnes, choisit T2 (2 places) plutôt que T6 (6 places)
  const forTwo = allocateOptimalTables(tables, 2);
  assert.deepEqual(forTwo?.tableIds, ["t2"]);
  assert.equal(forTwo?.isCombined, false);

  // Pour 7 personnes (aucune table unique >= 7), combine T4-A + T4-B (8 places)
  const forSeven = allocateOptimalTables(tables, 7);
  assert.equal(forSeven?.isCombined, true);
  assert.deepEqual(forSeven?.tableIds.sort(), ["t4a", "t4b"]);
  assert.equal(forSeven?.totalSeats, 8);
});

test("computeAvailableSlotsPure applique capacité globale, chevauchement et coupe-circuit", () => {
  const serviceDate = new Date("2026-12-20T00:00:00");
  const now = new Date("2026-12-20T10:00:00");

  const rule: EngineServiceRule = {
    id: "r1",
    name: "Midi",
    dayOfWeek: serviceDate.getDay(),
    startTime: "12:00",
    endTime: "13:00",
    slotIntervalMinutes: 30,
    defaultDurationMinutes: 90,
    largePartyDurationMinutes: 120,
    maxCoversPerSlot: 4,
    maxPartySizeOnline: 8,
    minLeadTimeMinutes: 60,
    isClosedManually: false,
  };

  const tables: EngineTable[] = [
    {
      id: "t1",
      name: "T1",
      minCovers: 1,
      maxCovers: 4,
      isActive: true,
      isOnlineBookable: true,
      combinableWith: [],
    },
  ];

  const slots = computeAvailableSlotsPure({
    date: serviceDate,
    partySize: 2,
    rules: [rule],
    tables,
    now,
    existingReservations: [
      {
        id: "res1",
        status: "CONFIRMED",
        startsAt: new Date("2026-12-20T12:00:00"),
        endsAt: new Date("2026-12-20T13:30:00"),
        covers: 4,
        assignedTableIds: ["t1"],
      },
    ],
  });

  // 12:00, 12:30, 13:00 chevauchent res1 (4 couverts = maxCoversPerSlot)
  assert.equal(slots.length, 3);
  assert.equal(slots[0].available, false);
  assert.equal(slots[0].reason, "CAPACITY_FULL");

  // Coupe-circuit manuel ferme tous les créneaux
  const closedSlots = computeAvailableSlotsPure({
    date: serviceDate,
    partySize: 2,
    rules: [{ ...rule, isClosedManually: true }],
    tables,
    now,
    existingReservations: [],
  });
  assert.equal(closedSlots.length, 0);
});
