"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { normalizeAlgerianPhone } from "@/lib/algeria-formatters";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sanitizeText } from "@/lib/security-guards";

export interface CustomerCrmSummary {
  customerId: string;
  fullName: string;
  phone: string;
  tags: string[];
  notes: string | null;
  visitCount: number;
  lastVisitAt: string | null;
  totalSpentDZD: number;
  averageSpendDZD: number;
  reliabilityScore: number;
  completedBookings: number;
  noShowCount: number;
  lateCancelCount: number;
}

const GetCrmSchema = z.object({
  restaurantId: z.string().uuid(),
  phone: z.string().min(6).max(30),
  guestName: z.string().max(120).optional(),
});

const UpdateCrmSchema = z.object({
  restaurantId: z.string().uuid(),
  customerId: z.string().uuid(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15),
  notes: z.string().max(1000).nullable().optional(),
});

/**
 * Récupère (ou initialise) la fiche Mini-CRM d'un client pour le cockpit B2B :
 * - Notes privées & tags scopés par restaurantId
 * - Score de fiabilité global depuis GuestProfile
 * - visitCount, lastVisitAt, averageSpendDZD calculés depuis les tickets POS clôturés (PAID)
 */
export async function getTableGuestCrmAction(
  rawInput: z.input<typeof GetCrmSchema>
): Promise<{ success: boolean; data?: CustomerCrmSummary; error?: string }> {
  try {
    const parsed = GetCrmSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { success: false, error: "Numéro de téléphone ou restaurant invalide." };
    }

    const { restaurantId, phone, guestName } = parsed.data;
    await requireTenantAccess(restaurantId);

    const normalizedPhone = normalizeAlgerianPhone(phone);

    const guestProfile = await prisma.guestProfile.findUnique({
      where: { phone: normalizedPhone },
    });

    let customer = await prisma.customer.findUnique({
      where: {
        restaurantId_phone: {
          restaurantId,
          phone: normalizedPhone,
        },
      },
    });

    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          restaurantId,
          guestProfileId: guestProfile?.id ?? null,
          userId: guestProfile?.userId ?? null,
          fullName: sanitizeText(guestName || "Client", 120) || "Client",
          phone: normalizedPhone,
        },
      });
    } else if (guestProfile && !customer.guestProfileId) {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: { guestProfileId: guestProfile.id },
      });
    }

    // Calcul temps réel depuis les tickets POS clôturés (PAID) liés au client ou à son téléphone
    const paidOrders = await prisma.tableOrder.findMany({
      where: {
        restaurantId,
        status: "PAID",
        OR: [
          { customerId: customer.id },
          { reservation: { guestPhone: normalizedPhone } },
        ],
      },
      select: {
        totalAmountDZD: true,
        paidAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    const completedReservationsCount = await prisma.reservation.count({
      where: {
        restaurantId,
        guestPhone: normalizedPhone,
        status: "COMPLETED",
      },
    });

    const visitCount = Math.max(
      paidOrders.length,
      completedReservationsCount,
      customer.totalVisits
    );
    const totalSpentDZD =
      paidOrders.length > 0
        ? paidOrders.reduce((sum, o) => sum + o.totalAmountDZD, 0)
        : customer.totalSpentDZD;
    const averageSpendDZD =
      paidOrders.length > 0
        ? Math.round(totalSpentDZD / paidOrders.length)
        : visitCount > 0
          ? Math.round(totalSpentDZD / visitCount)
          : 0;
    const lastVisitDate =
      paidOrders[0]?.paidAt ?? paidOrders[0]?.updatedAt ?? customer.lastVisitAt;

    if (
      visitCount !== customer.totalVisits ||
      totalSpentDZD !== customer.totalSpentDZD ||
      averageSpendDZD !== customer.averageSpendDZD
    ) {
      await prisma.customer.update({
        where: { id: customer.id },
        data: {
          totalVisits: visitCount,
          totalSpentDZD,
          averageSpendDZD,
          lastVisitAt: lastVisitDate ?? undefined,
        },
      });
    }

    return {
      success: true,
      data: {
        customerId: customer.id,
        fullName: customer.fullName,
        phone: customer.phone,
        tags: customer.tags,
        notes: customer.notes,
        visitCount,
        lastVisitAt: lastVisitDate ? lastVisitDate.toISOString() : null,
        totalSpentDZD,
        averageSpendDZD,
        reliabilityScore: guestProfile?.reliabilityScore ?? 100,
        completedBookings: guestProfile?.completedBookings ?? 0,
        noShowCount: guestProfile?.noShowCount ?? 0,
        lateCancelCount: guestProfile?.lateCancelCount ?? 0,
      },
    };
  } catch (error) {
    console.error("Erreur getTableGuestCrmAction:", error);
    return {
      success: false,
      error: "Impossible de charger la fiche CRM du client.",
    };
  }
}

export async function updateCustomerCrmAction(
  rawInput: z.input<typeof UpdateCrmSchema>
): Promise<{ success: boolean; error?: string }> {
  try {
    const parsed = UpdateCrmSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Données CRM invalides.",
      };
    }

    const { restaurantId, customerId, tags, notes } = parsed.data;
    await requireTenantAccess(restaurantId);

    const uniqueTags = Array.from(new Set(tags.map((t) => sanitizeText(t, 40)).filter(Boolean)));
    const cleanNotes = notes ? sanitizeText(notes, 1000) || null : null;

    await prisma.customer.updateMany({
      where: { id: customerId, restaurantId },
      data: {
        tags: uniqueTags,
        notes: cleanNotes,
      },
    });

    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    return { success: true };
  } catch (error) {
    console.error("Erreur updateCustomerCrmAction:", error);
    return { success: false, error: "Impossible de sauvegarder la fiche CRM." };
  }
}
