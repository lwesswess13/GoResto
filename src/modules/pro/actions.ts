"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireTenantAccess } from "@/lib/rbac";
import { Prisma, ReservationStatus, MemberRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { z } from "zod";
import { generateGuestAccessToken, sanitizeText } from "@/lib/security-guards";
import {
  applyReliabilityEventTx,
  isWithinTwoHoursOfService,
} from "@/modules/reservations/guest-profile";
import { awardGoPointsForCompletedBookingTx } from "@/modules/gopoints/actions";
import { releasePromoSlotCoversTx } from "@/modules/pro/promo-slots-actions";
import { sendPostMealReviewInviteSMS } from "@/lib/notifications";
import { normalizeAlgerianPhone } from "@/lib/algeria-formatters";

// 1. Mise à jour de statut avec score de fiabilité, GoPoints, CRM & invite avis 15s
export async function updateReservationStatus(
  reservationId: string,
  newStatus: ReservationStatus,
  billAmountDZD?: number
) {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Non autorisé" };

  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: {
      restaurant: true,
      assignedTables: { select: { tableId: true } },
    },
  });

  if (!reservation) return { success: false, error: "Réservation introuvable" };

  // Vérifier appartenance de l'employé/gérant
  const member = await prisma.restaurantMember.findFirst({
    where: { restaurantId: reservation.restaurantId, userId: session.user.id },
  });
  if (!member) return { success: false, error: "Accès refusé" };

  if (
    newStatus === "COMPLETED" &&
    reservation.restaurant.requireBillAmountOnExit &&
    (!billAmountDZD || billAmountDZD <= 0)
  ) {
    return {
      success: false,
      error: "Le gérant exige la saisie du montant de l'addition pour libérer la table.",
    };
  }

  const now = new Date();
  const dataToUpdate: Prisma.ReservationUpdateInput = { status: newStatus };

  if (newStatus === "SEATED") {
    dataToUpdate.seatedAt = now;
  }

  if (newStatus === "CANCELLED_BY_CUSTOMER" || newStatus === "CANCELLED_BY_RESTAURANT") {
    dataToUpdate.cancelledAt = now;
  }

  if (newStatus === "COMPLETED") {
    if (billAmountDZD && billAmountDZD > 0) {
      dataToUpdate.billAmountDZD = Math.round(billAmountDZD);
    }
    dataToUpdate.completedAt = now;
    if (!reservation.reviewInviteSentAt) {
      dataToUpdate.reviewInviteSentAt = now;
    }
  }

  const wasHonored =
    reservation.status === "SEATED" || reservation.status === "COMPLETED";
  const isNowHonored = newStatus === "SEATED" || newStatus === "COMPLETED";

  await prisma.$transaction(async (tx) => {
    await tx.reservation.update({
      where: { id: reservationId },
      data: dataToUpdate,
    });

    const tableIds = reservation.tableId
      ? [reservation.tableId]
      : reservation.assignedTables.map((a) => a.tableId);

    if (newStatus === "SEATED" && tableIds.length > 0) {
      await tx.diningTable.updateMany({
        where: { id: { in: tableIds } },
        data: { liveStatus: "OCCUPIED" },
      });
      await tx.tableSession.updateMany({
        where: { tableId: tableIds[0], status: "ACTIVE" },
        data: { status: "COMPLETED", endedAt: now },
      });
      await tx.tableSession.create({
        data: {
          restaurantId: reservation.restaurantId,
          tableId: tableIds[0],
          customerId: reservation.userId ?? null,
          status: "ACTIVE",
        },
      });
    } else if (
      (newStatus === "COMPLETED" ||
        newStatus === "NO_SHOW" ||
        newStatus === "CANCELLED_BY_CUSTOMER" ||
        newStatus === "CANCELLED_BY_RESTAURANT") &&
      tableIds.length > 0
    ) {
      await tx.diningTable.updateMany({
        where: { id: { in: tableIds } },
        data: { liveStatus: "FREE" },
      });
      await tx.tableSession.updateMany({
        where: { tableId: { in: tableIds }, status: "ACTIVE" },
        data: { status: "COMPLETED", endedAt: now },
      });
    }

    // Score de fiabilité (+5 si honoré pour la 1ère fois, -25 si no-show, -10 si annul. <2h)
    if (isNowHonored && !wasHonored && reservation.guestPhone) {
      await applyReliabilityEventTx(tx, {
        phone: reservation.guestPhone,
        userId: reservation.userId,
        event: "HONORED",
      });
    } else if (newStatus === "NO_SHOW" && reservation.status !== "NO_SHOW" && reservation.guestPhone) {
      await applyReliabilityEventTx(tx, {
        phone: reservation.guestPhone,
        userId: reservation.userId,
        event: "NO_SHOW",
      });
    } else if (
      newStatus === "CANCELLED_BY_CUSTOMER" &&
      reservation.status !== "CANCELLED_BY_CUSTOMER" &&
      reservation.guestPhone &&
      isWithinTwoHoursOfService(reservation.date, reservation.time, now)
    ) {
      await applyReliabilityEventTx(tx, {
        phone: reservation.guestPhone,
        userId: reservation.userId,
        event: "LATE_CANCEL",
      });
    }

    // Libérer les couverts PromoSlot si annulé ou no-show
    if (
      reservation.promoSlotId &&
      (newStatus === "CANCELLED_BY_CUSTOMER" ||
        newStatus === "CANCELLED_BY_RESTAURANT" ||
        newStatus === "NO_SHOW") &&
      reservation.status !== newStatus
    ) {
      await releasePromoSlotCoversTx(
        tx,
        reservation.promoSlotId,
        reservation.covers
      );
    }

    // Attribuer les GoPoints universels et mettre à jour le CRM restaurateur sur COMPLETED
    if (newStatus === "COMPLETED") {
      await awardGoPointsForCompletedBookingTx(tx, {
        userId: reservation.userId,
        restaurantId: reservation.restaurantId,
        restaurantName: reservation.restaurant.name,
        bookingId: reservation.id,
        isPromo: Boolean(reservation.promoSlotId),
      });

      const normPhone = normalizeAlgerianPhone(reservation.guestPhone);
      if (normPhone) {
        const spentIncrement = billAmountDZD && billAmountDZD > 0 ? Math.round(billAmountDZD) : 0;
        const existingCustomer = await tx.customer.findUnique({
          where: {
            restaurantId_phone: {
              restaurantId: reservation.restaurantId,
              phone: normPhone,
            },
          },
        });
        if (existingCustomer) {
          const nextVisits = existingCustomer.totalVisits + 1;
          const nextSpent = existingCustomer.totalSpentDZD + spentIncrement;
          await tx.customer.update({
            where: { id: existingCustomer.id },
            data: {
              totalVisits: nextVisits,
              totalSpentDZD: nextSpent,
              averageSpendDZD: nextVisits > 0 ? Math.round(nextSpent / nextVisits) : 0,
              lastVisitAt: now,
            },
          });
        } else {
          await tx.customer.create({
            data: {
              restaurantId: reservation.restaurantId,
              userId: reservation.userId,
              guestProfileId: reservation.guestProfileId,
              fullName: reservation.guestName,
              phone: normPhone,
              email: reservation.guestEmail,
              totalVisits: 1,
              totalSpentDZD: spentIncrement,
              averageSpendDZD: spentIncrement,
              lastVisitAt: now,
            },
          });
        }
      }
    }
  });

  // Invitation avis vérifié en 15 secondes (hors transaction)
  if (newStatus === "COMPLETED" && !reservation.reviewInviteSentAt && reservation.guestPhone) {
    await sendPostMealReviewInviteSMS({
      customerName: reservation.guestName,
      customerPhone: reservation.guestPhone,
      restaurantName: reservation.restaurant.name,
      restaurantSlug: reservation.restaurant.slug,
      referenceCode: reservation.referenceNumber,
      billAmountDZD: billAmountDZD ? Math.round(billAmountDZD) : reservation.billAmountDZD,
    }).catch((err) => console.error("Erreur envoi invite avis:", err));
  }

  revalidatePath("/pro");
  revalidatePath("/pro/reservations");
  revalidatePath("/pro/finances");
  revalidatePath("/account/loyalty");
  revalidatePath("/account/reservations");
  return { success: true };
}

// 2. Gestion des membres et des permissions par le Gérant (OWNER / MANAGER)
export async function updateMemberRoleAndPermissions(
  targetMemberId: string,
  newRole: MemberRole,
  canViewFinances: boolean
) {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Non autorisé" };

  const targetMember = await prisma.restaurantMember.findUnique({
    where: { id: targetMemberId },
  });
  if (!targetMember) return { success: false, error: "Membre introuvable" };

  const currentMember = await prisma.restaurantMember.findFirst({
    where: { restaurantId: targetMember.restaurantId, userId: session.user.id },
  });

  if (!currentMember || (currentMember.role !== "OWNER" && currentMember.role !== "MANAGER")) {
    return { success: false, error: "Seul le gérant peut modifier les permissions." };
  }

  if (currentMember.role !== "OWNER") {
    if (targetMember.role === "OWNER" || newRole === "OWNER") {
      return { success: false, error: "Seul le propriétaire peut attribuer ou modifier le rôle OWNER." };
    }
  }

  await prisma.restaurantMember.update({
    where: { id: targetMemberId },
    data: {
      role: newRole,
      canViewFinances: newRole === "OWNER" ? true : canViewFinances,
    },
  });

  revalidatePath("/pro/team");
  return { success: true };
}

// 3. Bascule de l'option "Prix de table obligatoire"
export async function toggleRequireBillAmount(restaurantId: string, required: boolean) {
  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Non autorisé" };

  const currentMember = await prisma.restaurantMember.findFirst({
    where: { restaurantId, userId: session.user.id },
  });

  if (!currentMember || currentMember.role !== "OWNER") {
    return { success: false, error: "Action réservée au propriétaire." };
  }

  await prisma.restaurant.update({
    where: { id: restaurantId },
    data: { requireBillAmountOnExit: required },
  });

  revalidatePath("/pro");
  return { success: true };
}

// 4. Création rapide Walk-in / Téléphone (5 secondes en plein service)
export async function createWalkInReservationAction(input: {
  restaurantId: string;
  guestName: string;
  guestPhone?: string;
  covers: number;
  dateStr: string;
  time: string;
  tableId?: string | null;
  seatImmediately?: boolean;
}): Promise<{ success: boolean; referenceNumber?: string; error?: string }> {
  try {
    await requireTenantAccess(input.restaurantId, "manage_tables");

    const cleanName = sanitizeText(input.guestName || "Client sur place", 80);
    const covers = Math.max(1, Math.min(20, Math.round(Number(input.covers) || 2)));
    const time = /^\d{2}:\d{2}$/.test(input.time) ? input.time : "20:00";

    if (input.tableId) {
      const table = await prisma.diningTable.findUnique({
        where: { id: input.tableId },
        select: { restaurantId: true },
      });
      if (!table || table.restaurantId !== input.restaurantId) {
        return { success: false, error: "Table invalide." };
      }
    }

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.randomBytes(6);
    let referenceNumber = "WI-";
    for (let i = 0; i < 6; i++) {
      referenceNumber += chars.charAt(bytes[i] % chars.length);
    }

    const { tokenHash } = generateGuestAccessToken();

    await prisma.reservation.create({
      data: {
        referenceNumber,
        guestAccessTokenHash: tokenHash,
        restaurantId: input.restaurantId,
        tableId: input.tableId || null,
        guestName: cleanName,
        guestPhone: input.guestPhone?.trim() || "+213000000000",
        date: new Date(input.dateStr),
        time,
        covers,
        status: input.seatImmediately
          ? ReservationStatus.SEATED
          : ReservationStatus.CONFIRMED,
        seatedAt: input.seatImmediately ? new Date() : null,
        specialRequests: input.seatImmediately ? "Walk-in" : "Réservation téléphone",
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    return { success: true, referenceNumber };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la création.",
    };
  }
}

const ManualConfirmRuleSchema = z.object({
  restaurantId: z.string().uuid(),
  enabled: z.boolean(),
  scoreThreshold: z.number().int().min(10).max(95).default(60),
  coversThreshold: z.number().int().min(2).max(20).default(6),
});

/**
 * Active ou configure la règle anti-no-show :
 * "Confirmation WhatsApp/Telegram manuelle ou appel requis si score < 60 ou groupe >= 6 personnes".
 */
export async function toggleManualConfirmRuleAction(
  rawInput: z.input<typeof ManualConfirmRuleSchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = ManualConfirmRuleSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Paramètres invalides.",
      };
    }

    const { restaurantId, enabled, scoreThreshold, coversThreshold } = parsed.data;
    const ctx = await requireTenantAccess(restaurantId);
    if (
      ctx.memberRole !== "OWNER" &&
      ctx.memberRole !== "MANAGER" &&
      ctx.memberRole !== "SUPER_ADMIN"
    ) {
      return { success: false, error: "Action réservée au gérant ou propriétaire." };
    }

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        manualConfirmRuleEnabled: enabled,
        manualConfirmScoreThreshold: scoreThreshold,
        manualConfirmCoversThreshold: coversThreshold,
      },
    });

    revalidatePath("/pro/settings");
    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    return { success: true };
  } catch (error) {
    console.error("Erreur toggleManualConfirmRuleAction:", error);
    return {
      success: false,
      error: "Impossible de mettre à jour la règle de confirmation manuelle.",
    };
  }
}
