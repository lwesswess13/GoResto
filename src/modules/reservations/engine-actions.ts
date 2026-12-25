"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import {
  Prisma,
  ReservationSource,
  ReservationStatus,
  ReservationType,
} from "@prisma/client";
import { isValid, parseISO } from "date-fns";
import { buildAlgiersDateTime, getAlgiersDayBounds } from "@/lib/algiers-time";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { z } from "zod";
import {
  isValidAlgerianPhone,
  normalizeAlgerianPhone,
} from "@/lib/algeria-formatters";
import {
  generateGuestAccessToken,
  sanitizeText,
} from "@/lib/security-guards";
import {
  ACTIVE_OCCUPYING_STATUSES,
  assertValidReservationTransition,
  InvalidStateTransitionError,
} from "@/lib/reservation-state-machine";
import {
  buildSlotDateTime,
  computeAvailableSlotsPure,
  EngineExistingReservation,
  EngineServiceRule,
} from "@/lib/availability-engine";
import {
  applyReliabilityEventTx,
  evaluateAutoConfirmRule,
  getOrCreateGuestProfileTx,
  isWithinTwoHoursOfService,
} from "./guest-profile";
import {
  consumePromoSlotTx,
  releasePromoSlotCoversTx,
} from "@/modules/pro/promo-slots-actions";
import { awardGoPointsForCompletedBookingTx } from "@/modules/gopoints/actions";
import { sendPostMealReviewInviteSMS } from "@/lib/notifications";
import { emitRealtimeEvent } from "@/lib/realtime";

const CreateReservationAtomicSchema = z.object({
  restaurantId: z.string().uuid(),
  type: z.enum(["ONLINE", "WALK_IN", "PHONE"]).default("ONLINE"),
  date: z.string().min(8),
  time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Heure invalide (HH:mm)"),
  partySize: z.number().int().min(1).max(30),
  guestName: z.string().trim().min(2).max(120),
  guestPhone: z
    .string()
    .trim()
    .refine(isValidAlgerianPhone, "Numéro de téléphone algérien invalide"),
  guestEmail: z.string().trim().email().optional().or(z.literal("")),
  specialRequests: z.string().max(500).optional(),
  promoSlotId: z.string().uuid().nullable().optional(),
  preferredTableIds: z.array(z.string().uuid()).optional(),
  source: z.enum(["WEB", "EMBED", "KIOSK", "WALK_IN"]).optional(),
});

const TransitionStatusSchema = z.object({
  reservationId: z.string().uuid(),
  nextStatus: z.enum([
    "PENDING",
    "CONFIRMED",
    "SEATED",
    "COMPLETED",
    "CANCELLED_BY_GUEST",
    "CANCELLED_BY_CUSTOMER",
    "CANCELLED_BY_RESTAURANT",
    "NO_SHOW",
  ]),
  billAmountDZD: z.number().int().positive().optional(),
});

const ServiceSlotRuleSchema = z.object({
  id: z.string().uuid().optional(),
  restaurantId: z.string().uuid(),
  name: z.string().trim().max(60).optional(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  slotIntervalMinutes: z.number().int().min(5).max(60).default(15),
  defaultDurationMinutes: z.number().int().min(30).max(240).default(90),
  largePartyDurationMinutes: z.number().int().min(45).max(300).default(120),
  maxCoversPerSlot: z.number().int().min(1).max(500),
  maxPartySizeOnline: z.number().int().min(1).max(30).default(8),
  minLeadTimeMinutes: z.number().int().min(0).max(1440).default(60),
  isClosedManually: z.boolean().default(false),
});

function generateRef(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "GR-";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(bytes[i] % chars.length);
  }
  return code;
}

/**
 * Création atomique anti-overbooking :
 * - Vérifie la disponibilité & alloue la/les table(s) optimale(s) dans une transaction Serializable.
 * - Normalise le téléphone en +213... et crée/lie GuestProfile.
 * - Gère ONLINE, PHONE et WALK_IN (statut SEATED immédiat + table OCCUPIED).
 */
export async function createReservationAtomic(
  rawInput: z.input<typeof CreateReservationAtomicSchema>
): Promise<{
  success: boolean;
  reservationId?: string;
  referenceNumber?: string;
  assignedTableIds?: string[];
  status?: ReservationStatus;
  error?: string;
}> {
  try {
    const parsed = CreateReservationAtomicSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données de réservation invalides.",
      };
    }

    const input = parsed.data;
    const parsedDate = parseISO(input.date);
    if (!isValid(parsedDate)) {
      return { success: false, error: "Date invalide." };
    }

    // Les Walk-ins & Phone bookings exigent un accès staff/restaurateur ;
    // les réservations ONLINE exigent un compte client GoResto actif et vérifié.
    let verifiedOnlineUser: {
      id: string;
      phone: string;
      name: string | null;
      email: string | null;
    } | null = null;

    if (input.type === "WALK_IN" || input.type === "PHONE") {
      await requireTenantAccess(input.restaurantId);
    } else {
      const session = await auth();
      if (!session?.user?.id) {
        return {
          success: false,
          error: "Authentification requise avec un compte GoResto vérifié.",
        };
      }
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          id: true,
          status: true,
          emailVerified: true,
          phone: true,
          name: true,
          email: true,
        },
      });
      if (!dbUser || dbUser.status !== "ACTIVE" || !dbUser.emailVerified) {
        return {
          success: false,
          error: "Authentification requise avec un compte GoResto vérifié.",
        };
      }
      if (!dbUser.phone) {
        return {
          success: false,
          error: "Veuillez renseigner votre numéro de téléphone dans votre profil avant de réserver.",
        };
      }
      verifiedOnlineUser = {
        id: dbUser.id,
        phone: normalizeAlgerianPhone(dbUser.phone),
        name: dbUser.name,
        email: dbUser.email,
      };
    }

    const normalizedPhone = verifiedOnlineUser
      ? verifiedOnlineUser.phone
      : normalizeAlgerianPhone(input.guestPhone);
    const isWalkIn = input.type === "WALK_IN";

    const { dayStart, dayEnd, dayOfWeek } = getAlgiersDayBounds(input.date);

    const created = await prisma.$transaction(
      async (tx) => {
        const restaurant = await tx.restaurant.findUnique({
          where: { id: input.restaurantId },
          include: {
            hours: { where: { dayOfWeek } },
          },
        });

        if (!restaurant || restaurant.status !== "ACTIVE") {
          throw new Error("RESTAURANT_UNAVAILABLE");
        }

        const rules = await tx.serviceSlotRule.findMany({
          where: { restaurantId: input.restaurantId, dayOfWeek },
        });

        const tables = await tx.diningTable.findMany({
          where: { restaurantId: input.restaurantId, isActive: true },
          select: {
            id: true,
            name: true,
            minCovers: true,
            maxCovers: true,
            isActive: true,
            isOnlineBookable: true,
            combinableWith: true,
          },
        });

        const startsAt = buildAlgiersDateTime(input.date, input.time);

        const existingRows = await tx.reservation.findMany({
          where: {
            restaurantId: input.restaurantId,
            status: { in: [...ACTIVE_OCCUPYING_STATUSES] },
            OR: [
              { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
              { date: { gte: dayStart, lte: dayEnd }, startsAt: null },
            ],
          },
          include: { assignedTables: { select: { tableId: true } } },
        });

        const existingReservations: EngineExistingReservation[] = existingRows.map((r) => {
          const fallbackDuration =
            r.covers >= 5
              ? Math.max(120, restaurant.avgMealMinutes || 90)
              : restaurant.avgMealMinutes || 90;
          const s = r.startsAt ?? buildSlotDateTime(r.date, r.time);
          const e = r.endsAt ?? new Date(s.getTime() + fallbackDuration * 60_000);
          return {
            id: r.id,
            status: r.status,
            startsAt: s,
            endsAt: e,
            covers: r.covers,
            assignedTableIds:
              r.assignedTables.length > 0
                ? r.assignedTables.map((at) => at.tableId)
                : r.tableId
                  ? [r.tableId]
                  : [],
          };
        });

        let effectiveRules: EngineServiceRule[] = rules;
        if (effectiveRules.length === 0) {
          const h = restaurant.hours[0];
          effectiveRules = [
            {
              id: "default-rule",
              name: "Service",
              dayOfWeek: parsedDate.getDay(),
              startTime: h?.lunchOpen || "11:00",
              endTime: h?.dinnerClose || "23:30",
              slotIntervalMinutes: 15,
              defaultDurationMinutes: restaurant.avgMealMinutes || 90,
              largePartyDurationMinutes: Math.max(120, restaurant.avgMealMinutes || 90),
              maxCoversPerSlot: restaurant.defaultCapacity || 40,
              maxPartySizeOnline: 8,
              minLeadTimeMinutes: isWalkIn ? 0 : restaurant.minNoticeMinutes || 30,
              isClosedManually: false,
            },
          ];
        }

        const slots = computeAvailableSlotsPure({
          date: parsedDate,
          partySize: input.partySize,
          rules: effectiveRules,
          tables,
          existingReservations,
          onlineOnly: input.type === "ONLINE",
        });

        const matchedSlot = slots.find((s) => s.time === input.time);
        let allocatedTableIds: string[] = [];
        let endsAt = new Date(
          startsAt.getTime() +
            (input.partySize >= 5 ? 120 : restaurant.avgMealMinutes || 90) * 60_000
        );

        if (matchedSlot) {
          if (!matchedSlot.available || !matchedSlot.allocationHint) {
            throw new Error(matchedSlot.reason || "NO_AVAILABILITY");
          }
          allocatedTableIds = matchedSlot.allocationHint.tableIds;
          endsAt = matchedSlot.endsAt;
        } else if (isWalkIn && input.preferredTableIds?.length) {
          // Vérifier que toutes les tables appartiennent au restaurant cible
          const validTables = await tx.diningTable.findMany({
            where: {
              id: { in: input.preferredTableIds },
              restaurantId: input.restaurantId,
              isActive: true,
            },
            select: { id: true },
          });
          if (validTables.length !== new Set(input.preferredTableIds).size) {
            throw new Error("TABLE_INVALID_FOR_RESTAURANT");
          }

          // Walk-in hors plage horaire standard avec table explicite
          const overlappingTableIds = new Set(
            existingReservations
              .filter((r) => r.startsAt < endsAt && r.endsAt > startsAt)
              .flatMap((r) => r.assignedTableIds)
          );
          const conflict = input.preferredTableIds.some((id) =>
            overlappingTableIds.has(id)
          );
          if (conflict) throw new Error("TABLE_OCCUPIED");
          allocatedTableIds = input.preferredTableIds;
        } else {
          throw new Error("SLOT_NOT_FOUND");
        }

        const matchedUser = verifiedOnlineUser
          ? { id: verifiedOnlineUser.id }
          : null;

        const guestProfile = await getOrCreateGuestProfileTx(tx, {
          phone: normalizedPhone,
          userId: matchedUser?.id ?? null,
        });
        if (guestProfile) {
          await applyReliabilityEventTx(tx, {
            phone: normalizedPhone,
            userId: matchedUser?.id ?? null,
            event: isWalkIn ? "HONORED" : "BOOKED",
          });
        }

        const confirmEval = isWalkIn
          ? { status: ReservationStatus.SEATED, requiresManualConfirm: false }
          : evaluateAutoConfirmRule(
              restaurant,
              guestProfile?.reliabilityScore ?? 100,
              input.partySize
            );

        let appliedPromoSlotId: string | null = null;
        let promoDiscountPercent: number | null = null;
        if (input.promoSlotId) {
          const consumed = await consumePromoSlotTx(tx, {
            promoSlotId: input.promoSlotId,
            restaurantId: input.restaurantId,
            date: parsedDate,
            time: input.time,
            covers: input.partySize,
          });
          appliedPromoSlotId = consumed.promoSlotId;
          promoDiscountPercent = consumed.discountPercent;
        }

        let referenceNumber = generateRef();
        for (let i = 0; i < 5; i++) {
          const exists = await tx.reservation.findUnique({
            where: { referenceNumber },
            select: { id: true },
          });
          if (!exists) break;
          referenceNumber = generateRef();
        }

        const { tokenHash } = generateGuestAccessToken();

        const reservation = await tx.reservation.create({
          data: {
            referenceNumber,
            guestAccessTokenHash: tokenHash,
            restaurantId: input.restaurantId,
            userId: matchedUser?.id ?? null,
            guestProfileId: guestProfile?.id ?? null,
            tableId: allocatedTableIds[0] ?? null,
            promoSlotId: appliedPromoSlotId,
            promoDiscountPercent,
            requiresManualConfirm: confirmEval.requiresManualConfirm,
            source: (input.source ??
              (isWalkIn ? "WALK_IN" : "WEB")) as ReservationSource,
            type: input.type as ReservationType,
            guestName: sanitizeText(input.guestName, 120),
            guestPhone: normalizedPhone,
            guestEmail: input.guestEmail ? input.guestEmail.trim() : null,
            date: parsedDate,
            time: input.time,
            startsAt,
            endsAt,
            covers: input.partySize,
            status: confirmEval.status,
            seatedAt: isWalkIn ? new Date() : null,
            specialRequests: input.specialRequests
              ? sanitizeText(input.specialRequests, 500) || null
              : null,
          },
        });

        if (allocatedTableIds.length > 0) {
          await tx.reservationTable.createMany({
            data: allocatedTableIds.map((tableId) => ({
              reservationId: reservation.id,
              tableId,
            })),
          });

          if (isWalkIn) {
            await tx.diningTable.updateMany({
              where: {
                id: { in: allocatedTableIds },
                restaurantId: input.restaurantId,
              },
              data: { liveStatus: "OCCUPIED" },
            });
          }
        }

        await emitRealtimeEvent(
          input.restaurantId,
          "RESERVATION_CREATED",
          {
            reservationId: reservation.id,
            type: reservation.type,
            status: reservation.status,
            tableIds: allocatedTableIds,
          },
          tx
        );

        return { reservation, allocatedTableIds };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    revalidatePath("/account/reservations");

    return {
      success: true,
      reservationId: created.reservation.id,
      referenceNumber: created.reservation.referenceNumber,
      assignedTableIds: created.allocatedTableIds,
      status: created.reservation.status,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "CAPACITY_FULL" ||
        error.message === "NO_TABLE_FIT" ||
        error.message === "NO_AVAILABILITY" ||
        error.message === "TABLE_OCCUPIED"
      ) {
        return {
          success: false,
          error: "Plus aucune table ou capacité disponible sur ce créneau.",
        };
      }
      if (error.message === "TOO_LARGE_ONLINE") {
        return {
          success: false,
          error: "Ce groupe dépasse la limite de réservation en ligne.",
        };
      }
      if (error.message === "SLOT_NOT_FOUND") {
        return {
          success: false,
          error: "Créneau fermé ou hors délai minimum de réservation.",
        };
      }
    }
    console.error("Erreur createReservationAtomic:", error);
    return {
      success: false,
      error: "Impossible de créer la réservation atomique.",
    };
  }
}

/**
 * Machine à états stricte avec effets de bord automatiques :
 * - -> SEATED : tables OCCUPIED + ouverture automatique d'un ticket POS lié.
 * - -> COMPLETED : libère tables, ajuste endsAt = now() si départ anticipé, +5 fiabilité, +GoPoints, CRM, invite avis 15s.
 * - -> NO_SHOW : libère tables, -25 fiabilité, +noShowCount, libère PromoSlot.
 */
export async function transitionReservationStatus(
  rawInput: z.input<typeof TransitionStatusSchema>
): Promise<{
  success: boolean;
  status?: ReservationStatus;
  posOrderId?: string | null;
  error?: string;
}> {
  try {
    const parsed = TransitionStatusSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres de transition invalides.",
      };
    }

    const { reservationId, nextStatus, billAmountDZD } = parsed.data;
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Authentification requise." };
    }

    const existingMeta = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { id: true, restaurantId: true, userId: true },
    });

    if (!existingMeta) {
      return { success: false, error: "Réservation introuvable." };
    }

    // RBAC : un restaurateur/staff/waiter du tenant, ou le client propriétaire pour CANCELLED_BY_GUEST
    const isGuestCancel =
      (nextStatus === "CANCELLED_BY_GUEST" || nextStatus === "CANCELLED_BY_CUSTOMER") &&
      existingMeta.userId === session.user.id;

    if (!isGuestCancel) {
      await requireTenantAccess(existingMeta.restaurantId);
    }

    const now = new Date();

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: {
          restaurant: true,
          assignedTables: { select: { tableId: true } },
          promoSlot: true,
        },
      });

      if (!existing) {
        throw new Error("Réservation introuvable.");
      }

      // Vérification stricte de la machine à états à l'intérieur de la transaction
      assertValidReservationTransition(existing.status, nextStatus);

      if (
        nextStatus === "COMPLETED" &&
        existing.restaurant.requireBillAmountOnExit &&
        (!billAmountDZD || billAmountDZD <= 0)
      ) {
        throw new Error(
          "Le gérant exige la saisie du montant de l'addition pour libérer la table."
        );
      }

      const tableIds =
        existing.assignedTables.length > 0
          ? existing.assignedTables.map((t) => t.tableId)
          : existing.tableId
            ? [existing.tableId]
            : [];

      const updateData: Prisma.ReservationUpdateInput = {
        status: nextStatus,
      };

      let createdPosOrderId: string | null = null;

      if (nextStatus === "SEATED") {
        updateData.seatedAt = now;

        if (tableIds.length > 0) {
          await tx.diningTable.updateMany({
            where: { id: { in: tableIds } },
            data: { liveStatus: "OCCUPIED" },
          });
        }

        // Ouverture automatique d'un ticket POS lié si inexistant
        const openOrder = await tx.tableOrder.findFirst({
          where: {
            reservationId: existing.id,
            status: { notIn: ["CANCELLED", "REFUNDED"] },
          },
          select: { id: true },
        });

        if (!openOrder) {
          const newOrder = await tx.tableOrder.create({
            data: {
              restaurantId: existing.restaurantId,
              diningTableId: tableIds[0] ?? null,
              reservationId: existing.id,
              orderType: "DINE_IN",
              status: "OPEN",
              promoSlotId: existing.promoSlotId ?? null,
              promoDiscountPercent: existing.promoDiscountPercent ?? null,
            },
          });
          createdPosOrderId = newOrder.id;
        } else {
          createdPosOrderId = openOrder.id;
        }

        // +5 fiabilité dès SEATED (si pas déjà attribué)
        if (existing.guestPhone) {
          await applyReliabilityEventTx(tx, {
            phone: existing.guestPhone,
            userId: existing.userId,
            event: "HONORED",
          });
        }
      } else if (nextStatus === "COMPLETED") {
        updateData.completedAt = now;
        if (billAmountDZD && billAmountDZD > 0) {
          updateData.billAmountDZD = Math.round(billAmountDZD);
        }
        // Libérer la table plus tôt pour la rotation si départ anticipé
        if (!existing.endsAt || now < existing.endsAt) {
          updateData.endsAt = now;
        }
        if (!existing.reviewInviteSentAt) {
          updateData.reviewInviteSentAt = now;
        }

        if (tableIds.length > 0) {
          await tx.diningTable.updateMany({
            where: { id: { in: tableIds } },
            data: { liveStatus: "FREE" },
          });
        }

        await awardGoPointsForCompletedBookingTx(tx, {
          userId: existing.userId,
          restaurantId: existing.restaurantId,
          restaurantName: existing.restaurant.name,
          bookingId: existing.id,
          isPromo: Boolean(existing.promoSlotId),
        });
      } else if (nextStatus === "NO_SHOW") {
        if (tableIds.length > 0) {
          await tx.diningTable.updateMany({
            where: { id: { in: tableIds } },
            data: { liveStatus: "FREE" },
          });
        }
        if (existing.guestPhone) {
          await applyReliabilityEventTx(tx, {
            phone: existing.guestPhone,
            userId: existing.userId,
            event: "NO_SHOW",
          });
        }
        if (existing.promoSlotId) {
          await releasePromoSlotCoversTx(tx, existing.promoSlotId, existing.covers);
        }
      } else if (
        nextStatus === "CANCELLED_BY_GUEST" ||
        nextStatus === "CANCELLED_BY_CUSTOMER" ||
        nextStatus === "CANCELLED_BY_RESTAURANT"
      ) {
        updateData.cancelledAt = now;
        if (tableIds.length > 0) {
          await tx.diningTable.updateMany({
            where: { id: { in: tableIds } },
            data: { liveStatus: "FREE" },
          });
        }
        if (
          (nextStatus === "CANCELLED_BY_GUEST" ||
            nextStatus === "CANCELLED_BY_CUSTOMER") &&
          existing.guestPhone &&
          isWithinTwoHoursOfService(existing.date, existing.time, now)
        ) {
          await applyReliabilityEventTx(tx, {
            phone: existing.guestPhone,
            userId: existing.userId,
            event: "LATE_CANCEL",
          });
        }
        if (existing.promoSlotId) {
          await releasePromoSlotCoversTx(tx, existing.promoSlotId, existing.covers);
        }
      }

      await tx.reservation.update({
        where: { id: existing.id },
        data: updateData,
      });

      await emitRealtimeEvent(
        existing.restaurantId,
        "RESERVATION_STATUS_CHANGED",
        {
          reservationId: existing.id,
          fromStatus: existing.status,
          toStatus: nextStatus,
          tableIds,
        },
        tx
      );

      return {
        posOrderId: createdPosOrderId,
        inviteInfo:
          nextStatus === "COMPLETED" &&
          !existing.reviewInviteSentAt &&
          existing.guestPhone
            ? {
                customerName: existing.guestName,
                customerPhone: existing.guestPhone,
                restaurantName: existing.restaurant.name,
                restaurantSlug: existing.restaurant.slug,
                referenceCode: existing.referenceNumber,
                billAmountDZD: billAmountDZD ?? existing.billAmountDZD,
              }
            : null,
      };
    });

    if (txResult.inviteInfo) {
      await sendPostMealReviewInviteSMS(txResult.inviteInfo).catch((e) =>
        console.error("Erreur envoi invite avis:", e)
      );
    }

    revalidatePath("/pro");
    revalidatePath("/pro/pos");
    revalidatePath("/pro/reservations");
    revalidatePath("/account/reservations");
    revalidatePath("/account/loyalty");

    return {
      success: true,
      status: nextStatus,
      posOrderId: txResult.posOrderId,
    };
  } catch (error) {
    if (error instanceof InvalidStateTransitionError) {
      return { success: false, error: error.message };
    }
    console.error("Erreur transitionReservationStatus:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de changer le statut de la réservation.",
    };
  }
}

/**
 * RBAC strict (OWNER / MANAGER uniquement) : crée ou met à jour une ServiceSlotRule.
 * STAFF / WAITER / SERVER n'ont pas le droit de modifier les règles de capacité.
 */
export async function upsertServiceSlotRuleAction(
  rawInput: z.input<typeof ServiceSlotRuleSchema>
): Promise<{ success: boolean; ruleId?: string; error?: string }> {
  try {
    const parsed = ServiceSlotRuleSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Règle de service invalide.",
      };
    }

    const input = parsed.data;
    const ctx = await requireTenantAccess(input.restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return {
        success: false,
        error:
          "Accès refusé : seuls le propriétaire ou le gérant peuvent modifier les règles de capacité.",
      };
    }

    const data = {
      restaurantId: input.restaurantId,
      name: input.name || null,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      slotIntervalMinutes: input.slotIntervalMinutes,
      defaultDurationMinutes: input.defaultDurationMinutes,
      largePartyDurationMinutes: input.largePartyDurationMinutes,
      maxCoversPerSlot: input.maxCoversPerSlot,
      maxPartySizeOnline: input.maxPartySizeOnline,
      minLeadTimeMinutes: input.minLeadTimeMinutes,
      isClosedManually: input.isClosedManually,
    };

    let ruleId: string;
    if (input.id) {
      const updated = await prisma.serviceSlotRule.updateMany({
        where: { id: input.id, restaurantId: input.restaurantId },
        data,
      });
      if (updated.count === 0) {
        return {
          success: false,
          error: "Règle de capacité introuvable pour cet établissement.",
        };
      }
      ruleId = input.id;
    } else {
      const createdRule = await prisma.serviceSlotRule.create({ data });
      ruleId = createdRule.id;
    }

    revalidatePath("/pro");
    revalidatePath("/pro/hours");
    revalidatePath("/pro/settings");

    return { success: true, ruleId };
  } catch (error) {
    console.error("Erreur upsertServiceSlotRuleAction:", error);
    return {
      success: false,
      error: "Impossible d'enregistrer la règle de capacité.",
    };
  }
}

/**
 * Coupe-circuit d'urgence (OWNER / MANAGER uniquement) pour fermer/rouvrir un service.
 */
export async function toggleServiceClosureAction(
  restaurantId: string,
  ruleId: string,
  isClosedManually: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantAccess(restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return {
        success: false,
        error:
          "Accès refusé : seuls le propriétaire ou le gérant peuvent activer le coupe-circuit.",
      };
    }

    await prisma.serviceSlotRule.updateMany({
      where: { id: ruleId, restaurantId },
      data: { isClosedManually },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/hours");
    return { success: true };
  } catch (error) {
    console.error("Erreur toggleServiceClosureAction:", error);
    return { success: false, error: "Erreur lors de la mise à jour du coupe-circuit." };
  }
}
