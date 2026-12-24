"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { Prisma, ReservationSource } from "@prisma/client";
import { isValid, parseISO } from "date-fns";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { z } from "zod";
import { timeToMinutes } from "./availability";
import {
  isValidAlgerianPhone,
  normalizeAlgerianPhone,
} from "@/lib/algeria-formatters";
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
} from "./guest-profile";
import { consumePromoSlotTx } from "@/modules/pro/promo-slots-actions";

const EmbedBookingSchema = z.object({
  restaurantId: z.string().uuid(),
  date: z.string().min(8),
  time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Heure invalide"),
  covers: z.number().int().min(1).max(20),
  guestName: z.string().trim().min(2, "Nom requis").max(120),
  guestPhone: z
    .string()
    .trim()
    .refine(isValidAlgerianPhone, "Numéro de téléphone algérien invalide (ex: 0550 12 34 56)"),
  guestEmail: z.string().trim().email("Email invalide").optional().or(z.literal("")),
  specialRequests: z.string().max(500).optional(),
  promoSlotId: z.string().uuid().nullable().optional(),
});

function generateReferenceNumber(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "GR-";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(bytes[i] % chars.length);
  }
  return code;
}

export async function createEmbedReservationAction(
  rawInput: z.input<typeof EmbedBookingSchema>
): Promise<{
  success: boolean;
  referenceNumber?: string;
  status?: string;
  promoDiscountPercent?: number | null;
  error?: string;
}> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return {
        success: false,
        error: "Authentification requise avec un compte GoResto vérifié.",
      };
    }

    const verifiedUser = await prisma.user.findUnique({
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

    if (!verifiedUser || verifiedUser.status !== "ACTIVE" || !verifiedUser.emailVerified) {
      return {
        success: false,
        error: "Authentification requise avec un compte GoResto vérifié.",
      };
    }

    if (!verifiedUser.phone) {
      return {
        success: false,
        error: "Veuillez renseigner votre numéro de téléphone dans votre profil avant de réserver.",
      };
    }

    const parsed = EmbedBookingSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Formulaire invalide.",
      };
    }

    const input = parsed.data;
    const parsedDate = parseISO(input.date);
    if (!isValid(parsedDate)) {
      return { success: false, error: "Date de réservation invalide." };
    }

    const normalizedPhone = normalizeAlgerianPhone(verifiedUser.phone);
    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(
      `embed:${reqMeta.ipAddress}:${normalizedPhone}`,
      RATE_LIMITS.RESERVATION
    );
    if (!rl.allowed) {
      return {
        success: false,
        error: `Trop de tentatives. Réessayez dans ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s).`,
      };
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: input.restaurantId },
      include: { tables: { where: { isActive: true } } },
    });

    if (!restaurant || restaurant.status !== "ACTIVE") {
      return { success: false, error: "Établissement indisponible." };
    }

    const [reqHour, reqMinute] = input.time.split(":").map(Number);
    const slotDateTime = new Date(parsedDate);
    slotDateTime.setHours(reqHour, reqMinute, 0, 0);
    const minNoticeMs = (restaurant.minNoticeMinutes || 0) * 60_000;
    if (slotDateTime.getTime() < Date.now() + minNoticeMs) {
      return {
        success: false,
        error: "Ce créneau est dépassé ou ne respecte pas le délai minimum.",
      };
    }

    const matchedUser = { id: verifiedUser.id };

    const blockDuration = restaurant.avgMealMinutes || 90;
    const reqStartMin = timeToMinutes(input.time);
    const reqEndMin = reqStartMin + blockDuration;

    const created = await prisma.$transaction(
      async (tx) => {
        const compatibleTables = restaurant.tables.filter(
          (t) => input.covers >= t.minCovers && input.covers <= t.maxCovers
        );
        if (restaurant.tables.length > 0 && compatibleTables.length === 0) {
          throw new Error("TABLES_FULL");
        }

        const startOfDay = new Date(parsedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(parsedDate);
        endOfDay.setHours(23, 59, 59, 999);

        const existingReservations = await tx.reservation.findMany({
          where: {
            restaurantId: restaurant.id,
            date: { gte: startOfDay, lte: endOfDay },
            status: { in: ["CONFIRMED", "SEATED", "PENDING"] },
          },
          select: { tableId: true, time: true, covers: true },
        });

        const blockedTableIds = new Set<string>();
        for (const res of existingReservations) {
          const resStartMin = timeToMinutes(res.time);
          const resEndMin = resStartMin + blockDuration;
          if (reqStartMin < resEndMin && reqEndMin > resStartMin && res.tableId) {
            blockedTableIds.add(res.tableId);
          }
        }

        let assignedTableId: string | null = null;
        if (compatibleTables.length > 0) {
          const freeTable = compatibleTables.find((t) => !blockedTableIds.has(t.id));
          if (!freeTable) throw new Error("TABLES_FULL");
          assignedTableId = freeTable.id;
        } else {
          const currentGuests = existingReservations
            .filter((r) => {
              const rStart = timeToMinutes(r.time);
              return reqStartMin < rStart + blockDuration && reqEndMin > rStart;
            })
            .reduce((sum, r) => sum + r.covers, 0);
          if (currentGuests + input.covers > restaurant.defaultCapacity) {
            throw new Error("TABLES_FULL");
          }
        }

        const guestProfile = await getOrCreateGuestProfileTx(tx, {
          phone: normalizedPhone,
          userId: matchedUser?.id ?? null,
        });
        if (guestProfile) {
          await applyReliabilityEventTx(tx, {
            phone: normalizedPhone,
            userId: matchedUser?.id ?? null,
            event: "BOOKED",
          });
        }

        const confirmEval = evaluateAutoConfirmRule(
          restaurant,
          guestProfile?.reliabilityScore ?? 100,
          input.covers
        );

        let appliedPromoSlotId: string | null = null;
        let promoDiscountPercent: number | null = null;
        if (input.promoSlotId) {
          const consumed = await consumePromoSlotTx(tx, {
            promoSlotId: input.promoSlotId,
            restaurantId: restaurant.id,
            date: parsedDate,
            time: input.time,
            covers: input.covers,
          });
          appliedPromoSlotId = consumed.promoSlotId;
          promoDiscountPercent = consumed.discountPercent;
        }

        let referenceNumber = generateReferenceNumber();
        for (let i = 0; i < 5; i++) {
          const collision = await tx.reservation.findUnique({
            where: { referenceNumber },
            select: { id: true },
          });
          if (!collision) break;
          referenceNumber = generateReferenceNumber();
        }

        const { tokenHash } = generateGuestAccessToken();

        return tx.reservation.create({
          data: {
            referenceNumber,
            guestAccessTokenHash: tokenHash,
            restaurantId: restaurant.id,
            userId: matchedUser?.id ?? null,
            guestProfileId: guestProfile?.id ?? null,
            tableId: assignedTableId,
            promoSlotId: appliedPromoSlotId,
            promoDiscountPercent,
            requiresManualConfirm: confirmEval.requiresManualConfirm,
            source: ReservationSource.EMBED,
            guestName: sanitizeText(input.guestName, 120),
            guestPhone: normalizedPhone,
            guestEmail: input.guestEmail ? input.guestEmail.trim() : null,
            date: parsedDate,
            time: input.time,
            covers: input.covers,
            status: confirmEval.status,
            specialRequests: input.specialRequests
              ? sanitizeText(input.specialRequests, 500) || null
              : null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    await logAuditEvent({
      action: "RESERVATION_CREATED",
      actorId: matchedUser?.id ?? null,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      resourceId: created.id,
      metadata: {
        source: "EMBED",
        referenceNumber: created.referenceNumber,
        restaurantId: restaurant.id,
        covers: input.covers,
      },
    });

    revalidatePath(`/restaurant/${restaurant.slug}`);
    revalidatePath("/pro");
    revalidatePath("/pro/reservations");

    return {
      success: true,
      referenceNumber: created.referenceNumber,
      status: created.status,
      promoDiscountPercent: created.promoDiscountPercent,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "TABLES_FULL") {
        return { success: false, error: "Plus de table disponible sur ce créneau." };
      }
      if (error.message === "PROMO_SLOT_FULL") {
        return {
          success: false,
          error: "Le quota promo pour ce créneau est complet.",
        };
      }
      if (error.message.startsWith("PROMO_SLOT_")) {
        return { success: false, error: "Créneau promotionnel indisponible." };
      }
    }
    console.error("Erreur createEmbedReservationAction:", error);
    return { success: false, error: "Erreur lors de la réservation." };
  }
}
