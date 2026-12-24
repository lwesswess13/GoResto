import { ReservationStatus } from "@prisma/client";

export class InvalidStateTransitionError extends Error {
  public readonly fromStatus: ReservationStatus;
  public readonly toStatus: ReservationStatus;

  constructor(fromStatus: ReservationStatus, toStatus: ReservationStatus) {
    super(
      `Transition d'état interdite : impossible de passer de "${fromStatus}" à "${toStatus}".`
    );
    this.name = "InvalidStateTransitionError";
    this.fromStatus = fromStatus;
    this.toStatus = toStatus;
  }
}

/**
 * Transitions strictement autorisées par la machine à états GoResto (façon TheFork Manager).
 */
export const ALLOWED_RESERVATION_TRANSITIONS: Record<
  ReservationStatus,
  readonly ReservationStatus[]
> = {
  PENDING: [
    "CONFIRMED",
    "CANCELLED_BY_GUEST",
    "CANCELLED_BY_CUSTOMER",
    "CANCELLED_BY_RESTAURANT",
  ],
  CONFIRMED: [
    "SEATED",
    "NO_SHOW",
    "CANCELLED_BY_GUEST",
    "CANCELLED_BY_CUSTOMER",
    "CANCELLED_BY_RESTAURANT",
  ],
  SEATED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED_BY_GUEST: [],
  CANCELLED_BY_CUSTOMER: [],
  CANCELLED_BY_RESTAURANT: [],
  NO_SHOW: [],
  REJECTED: [],
};

export function canTransitionReservationStatus(
  fromStatus: ReservationStatus,
  toStatus: ReservationStatus
): boolean {
  const allowed = ALLOWED_RESERVATION_TRANSITIONS[fromStatus] ?? [];
  return allowed.includes(toStatus);
}

/**
 * Vérifie la transition et lève InvalidStateTransitionError si elle est illégale.
 */
export function assertValidReservationTransition(
  fromStatus: ReservationStatus,
  toStatus: ReservationStatus
): void {
  if (!canTransitionReservationStatus(fromStatus, toStatus)) {
    throw new InvalidStateTransitionError(fromStatus, toStatus);
  }
}

/**
 * Indique si un statut occupe activement des tables et des couverts.
 */
export const ACTIVE_OCCUPYING_STATUSES: readonly ReservationStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
];
