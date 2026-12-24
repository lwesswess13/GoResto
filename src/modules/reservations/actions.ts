"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { Prisma, ReservationSource, ReservationStatus } from "@prisma/client";
import { isValid, parseISO } from "date-fns";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { timeToMinutes } from "./availability";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  generateGuestAccessToken,
  getRequestMeta,
  sanitizeText,
} from "@/lib/security-guards";
import { logAuditEvent } from "@/modules/audit/audit-logger";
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

export type ReservationFormState = {
  success: boolean;
  referenceNumber?: string;
  error?: string;
  requiresAuth?: boolean;
};

function generateReferenceNumber(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "GR-";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(bytes[i] % chars.length);
  }
  return code;
}

export async function createReservation(
  prevState: ReservationFormState | null,
  formData: FormData
): Promise<ReservationFormState> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return {
        success: false,
        requiresAuth: true,
        error: "Vous devez être connecté à un compte GoResto pour effectuer une réservation.",
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        emailVerified: true,
      },
    });

    if (!user || user.status !== "ACTIVE" || !user.emailVerified) {
      return {
        success: false,
        requiresAuth: true,
        error: "Authentification requise avec un compte GoResto vérifié.",
      };
    }

    const restaurantId = formData.get("restaurantId") as string;
    const dateStr = formData.get("date") as string;
    const time = formData.get("time") as string;
    const covers = parseInt(formData.get("covers") as string, 10);
    const promoSlotId = ((formData.get("promoSlotId") as string) || "").trim() || null;
    const rawSource = (formData.get("source") as string) || "WEB";
    const source: ReservationSource =
      rawSource === "EMBED" ? "EMBED" : "WEB";
    const rawSpecialRequests = (formData.get("specialRequests") as string) || null;
    const specialRequests = rawSpecialRequests
      ? sanitizeText(rawSpecialRequests, 500) || null
      : null;

    if (
      !restaurantId ||
      !dateStr ||
      !time ||
      !/^([01]\d|2[0-3]):([0-5]\d)$/.test(time) ||
      isNaN(covers) ||
      covers <= 0 ||
      covers > 20
    ) {
      return {
        success: false,
        error: "Veuillez sélectionner une date, une heure et un nombre de personnes valides (1 à 20).",
      };
    }

    const parsedDate = parseISO(dateStr);
    if (!isValid(parsedDate)) {
      return {
        success: false,
        error: "Date de réservation invalide.",
      };
    }

    const guestName = sanitizeText(user.name || "Client GoResto", 120);
    const guestPhone = user.phone || "";
    const guestEmail = user.email || null;

    // Rate limiting anti-abus : max 3 réservations par IP / téléphone par heure
    const reqMeta = await getRequestMeta();
    const rateKey = guestPhone
      ? `res:${reqMeta.ipAddress}:${guestPhone}`
      : `res:${reqMeta.ipAddress}:${user.id}`;
    const rl = checkRateLimit(rateKey, RATE_LIMITS.RESERVATION);
    if (!rl.allowed) {
      await logAuditEvent({
        action: "RATE_LIMIT_TRIGGERED",
        actorId: user.id,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
        resourceId: restaurantId,
        metadata: { scope: "createReservation", retryAfterSeconds: rl.retryAfterSeconds },
      });
      return {
        success: false,
        error: `Trop de réservations effectuées récemment. Réessayez dans ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s).`,
      };
    }

    if (!guestPhone) {
      return {
        success: false,
        error: "Veuillez renseigner votre numéro de téléphone dans votre profil avant de réserver.",
      };
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        tables: {
          where: { isActive: true },
        },
      },
    });

    if (!restaurant || restaurant.status !== "ACTIVE") {
      return {
        success: false,
        error: "Cet établissement n'est pas disponible pour la réservation.",
      };
    }

    const reservationDate = parsedDate;
    const [reqHour, reqMinute] = time.split(":").map(Number);
    const slotDateTime = new Date(reservationDate);
    slotDateTime.setHours(reqHour, reqMinute, 0, 0);
    const minNoticeMs = (restaurant.minNoticeMinutes || 0) * 60_000;
    if (slotDateTime.getTime() < Date.now() + minNoticeMs) {
      return {
        success: false,
        error: "Ce créneau est dépassé ou ne respecte pas le délai minimum de réservation.",
      };
    }

    const blockDuration = restaurant.avgMealMinutes || 90;
    const reqStartMin = timeToMinutes(time);
    const reqEndMin = reqStartMin + blockDuration;

    // Transaction atomique (Serializable) pour réserver et bloquer la table sans double-booking
    const created = await prisma.$transaction(async (tx) => {
      // 1. Chercher les tables physiques compatibles
      const compatibleTables = restaurant.tables.filter(
        (t) => covers >= t.minCovers && covers <= t.maxCovers
      );

      if (restaurant.tables.length > 0 && compatibleTables.length === 0) {
        throw new Error("TABLES_FULL");
      }

      // 2. Récupérer les réservations existantes de la journée qui se chevauchent
      const startOfDay = new Date(reservationDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(reservationDate);
      endOfDay.setHours(23, 59, 59, 999);

      const existingReservations = await tx.reservation.findMany({
        where: {
          restaurantId,
          date: { gte: startOfDay, lte: endOfDay },
          status: { in: ["CONFIRMED", "SEATED", "PENDING"] },
        },
        select: {
          tableId: true,
          time: true,
          covers: true,
        },
      });

      // Trouver les tables bloquées sur cette tranche horaire
      const blockedTableIds = new Set<string>();
      for (const res of existingReservations) {
        const resStartMin = timeToMinutes(res.time);
        const resEndMin = resStartMin + blockDuration;
        const overlaps = reqStartMin < resEndMin && reqEndMin > resStartMin;

        if (overlaps && res.tableId) {
          blockedTableIds.add(res.tableId);
        }
      }

      // Sélectionner une table libre
      let assignedTableId: string | null = null;
      if (compatibleTables.length > 0) {
        const freeTable = compatibleTables.find((t) => !blockedTableIds.has(t.id));
        if (!freeTable) {
          throw new Error("TABLES_FULL");
        }
        assignedTableId = freeTable.id;
      } else {
        // Si gestion par capacité globale
        const currentGuests = existingReservations
          .filter((r) => {
            const rStart = timeToMinutes(r.time);
            const rEnd = rStart + blockDuration;
            return reqStartMin < rEnd && reqEndMin > rStart;
          })
          .reduce((sum, r) => sum + r.covers, 0);

        if (currentGuests + covers > restaurant.defaultCapacity) {
          throw new Error("TABLES_FULL");
        }
      }

      let referenceNumber = generateReferenceNumber();
      for (let attempt = 0; attempt < 5; attempt++) {
        const collision = await tx.reservation.findUnique({
          where: { referenceNumber },
          select: { id: true },
        });
        if (!collision) break;
        referenceNumber = generateReferenceNumber();
      }

      const { tokenHash } = generateGuestAccessToken();

      // 3. Profil de fiabilité global + règle d'auto-confirmation
      const guestProfile = await getOrCreateGuestProfileTx(tx, {
        phone: guestPhone,
        userId: user.id,
      });
      if (guestProfile) {
        await applyReliabilityEventTx(tx, {
          phone: guestPhone,
          userId: user.id,
          event: "BOOKED",
        });
      }

      const confirmEval = evaluateAutoConfirmRule(
        restaurant,
        guestProfile?.reliabilityScore ?? 100,
        covers
      );

      // 4. Consommation atomique du PromoSlot si sélectionné (anti-overbooking)
      let appliedPromoSlotId: string | null = null;
      let promoDiscountPercent: number | null = null;
      if (promoSlotId) {
        const consumed = await consumePromoSlotTx(tx, {
          promoSlotId,
          restaurantId,
          date: reservationDate,
          time,
          covers,
        });
        appliedPromoSlotId = consumed.promoSlotId;
        promoDiscountPercent = consumed.discountPercent;
      }

      return await tx.reservation.create({
        data: {
          referenceNumber,
          guestAccessTokenHash: tokenHash,
          restaurantId,
          userId: user.id,
          guestProfileId: guestProfile?.id ?? null,
          tableId: assignedTableId,
          promoSlotId: appliedPromoSlotId,
          promoDiscountPercent,
          requiresManualConfirm: confirmEval.requiresManualConfirm,
          source,
          guestName,
          guestPhone,
          guestEmail,
          date: reservationDate,
          time,
          covers,
          status: confirmEval.status,
          specialRequests,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await logAuditEvent({
      action: "RESERVATION_CREATED",
      actorId: user.id,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      resourceId: created.id,
      metadata: {
        referenceNumber: created.referenceNumber,
        restaurantId,
        covers,
      },
    });

    revalidatePath(`/restaurant/${restaurant.slug}`);
    revalidatePath("/account/reservations");
    revalidatePath("/pro");

    return {
      success: true,
      referenceNumber: created.referenceNumber,
    };
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "TABLES_FULL") {
        return {
          success: false,
          error: "Toutes les tables sont déjà occupées ou réservées sur ce créneau horaire.",
        };
      }
      if (error.message === "PROMO_SLOT_FULL") {
        return {
          success: false,
          error: "Ce créneau promotionnel vient d'atteindre son quota maximum de couverts.",
        };
      }
      if (error.message.startsWith("PROMO_SLOT_")) {
        return {
          success: false,
          error: "Ce créneau promotionnel n'est plus disponible pour cette date ou heure.",
        };
      }
    }
    console.error("Erreur createReservation:", error);
    return {
      success: false,
      error: "Une erreur est survenue lors de la réservation.",
    };
  }
}

export async function cancelCustomerReservationAction(
  reservationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { restaurant: { select: { slug: true } } },
    });

    if (!reservation || reservation.userId !== session.user.id) {
      return { success: false, error: "Réservation introuvable." };
    }

    if (reservation.status !== "PENDING" && reservation.status !== "CONFIRMED") {
      return {
        success: false,
        error: "Cette réservation ne peut plus être annulée.",
      };
    }

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.reservation.update({
        where: { id: reservationId },
        data: {
          status: ReservationStatus.CANCELLED_BY_CUSTOMER,
          cancelledAt: now,
        },
      });

      if (
        reservation.guestPhone &&
        isWithinTwoHoursOfService(reservation.date, reservation.time, now)
      ) {
        await applyReliabilityEventTx(tx, {
          phone: reservation.guestPhone,
          userId: reservation.userId,
          event: "LATE_CANCEL",
        });
      }

      if (reservation.promoSlotId) {
        await releasePromoSlotCoversTx(
          tx,
          reservation.promoSlotId,
          reservation.covers
        );
      }

      await tx.analyticsEvent.create({
        data: {
          eventType: "RESERVATION_CANCELLED",
          restaurantId: reservation.restaurantId,
          userId: session.user.id,
          path: "/account/reservations",
        },
      });
    });

    revalidatePath("/account/reservations");
    revalidatePath(`/restaurant/${reservation.restaurant.slug}`);
    revalidatePath("/pro");
    revalidatePath("/pro/reservations");

    return { success: true };
  } catch (error) {
    console.error("Erreur cancelCustomerReservationAction:", error);
    return {
      success: false,
      error: "Impossible d'annuler cette réservation pour le moment.",
    };
  }
}

export async function updateCustomerReservationAction(input: {
  reservationId: string;
  covers: number;
  specialRequests?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const covers = Math.round(Number(input.covers));
    if (!Number.isFinite(covers) || covers < 1 || covers > 20) {
      return { success: false, error: "Nombre de couverts invalide (1 à 20)." };
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id: input.reservationId },
      include: {
        restaurant: {
          include: { tables: { where: { isActive: true } } },
        },
      },
    });

    if (!reservation || reservation.userId !== session.user.id) {
      return { success: false, error: "Réservation introuvable." };
    }

    if (reservation.status !== "PENDING" && reservation.status !== "CONFIRMED") {
      return {
        success: false,
        error: "Cette réservation ne peut plus être modifiée.",
      };
    }

    const cleanNote = input.specialRequests
      ? sanitizeText(input.specialRequests, 500) || null
      : null;

    await prisma.$transaction(
      async (tx) => {
        const fresh = await tx.reservation.findUnique({
          where: { id: reservation.id },
          include: {
            restaurant: {
              include: { tables: { where: { isActive: true } } },
            },
          },
        });
        if (!fresh || fresh.userId !== session.user.id) {
          throw new Error("RESERVATION_NOT_FOUND");
        }
        if (fresh.status !== "PENDING" && fresh.status !== "CONFIRMED") {
          throw new Error("RESERVATION_LOCKED");
        }

        let nextTableId = fresh.tableId;
        const blockDuration = fresh.restaurant.avgMealMinutes || 90;
        const reqStartMin = timeToMinutes(fresh.time);
        const reqEndMin = reqStartMin + blockDuration;

        const startOfDay = new Date(fresh.date);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(fresh.date);
        endOfDay.setHours(23, 59, 59, 999);

        const existingReservations = await tx.reservation.findMany({
          where: {
            restaurantId: fresh.restaurantId,
            id: { not: fresh.id },
            date: { gte: startOfDay, lte: endOfDay },
            status: { in: ["CONFIRMED", "SEATED", "PENDING"] },
          },
          select: { tableId: true, time: true, covers: true },
        });

        if (fresh.restaurant.tables.length > 0) {
          const blockedTableIds = new Set<string>();
          for (const res of existingReservations) {
            const resStartMin = timeToMinutes(res.time);
            const resEndMin = resStartMin + blockDuration;
            if (reqStartMin < resEndMin && reqEndMin > resStartMin && res.tableId) {
              blockedTableIds.add(res.tableId);
            }
          }

          const currentTable = fresh.restaurant.tables.find(
            (t) => t.id === fresh.tableId
          );
          if (
            !currentTable ||
            covers < currentTable.minCovers ||
            covers > currentTable.maxCovers ||
            blockedTableIds.has(currentTable.id)
          ) {
            const compatible = fresh.restaurant.tables.find(
              (t) =>
                covers >= t.minCovers &&
                covers <= t.maxCovers &&
                !blockedTableIds.has(t.id)
            );
            if (!compatible) {
              throw new Error(`NO_TABLE_FOR_COVERS:${covers}`);
            }
            nextTableId = compatible.id;
          }
        } else {
          const currentGuests = existingReservations
            .filter((r) => {
              const rStart = timeToMinutes(r.time);
              return reqStartMin < rStart + blockDuration && reqEndMin > rStart;
            })
            .reduce((sum, r) => sum + r.covers, 0);

          if (currentGuests + covers > fresh.restaurant.defaultCapacity) {
            throw new Error(`NO_TABLE_FOR_COVERS:${covers}`);
          }
        }

        await tx.reservation.update({
          where: { id: fresh.id },
          data: {
            covers,
            tableId: nextTableId,
            specialRequests: cleanNote,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/account/reservations");
    revalidatePath("/pro");
    revalidatePath("/pro/reservations");

    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.startsWith("NO_TABLE_FOR_COVERS:")) {
        const c = error.message.split(":")[1];
        return {
          success: false,
          error: `Aucune table disponible pour ${c} couverts sur ce créneau.`,
        };
      }
      if (error.message === "RESERVATION_LOCKED") {
        return {
          success: false,
          error: "Cette réservation ne peut plus être modifiée.",
        };
      }
    }
    console.error("Erreur updateCustomerReservationAction:", error);
    return {
      success: false,
      error: "Impossible de modifier cette réservation.",
    };
  }
}
