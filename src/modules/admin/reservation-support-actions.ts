"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { ReservationStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

export interface SupportReservationDossier {
  id: string;
  referenceNumber: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string | null;
  date: string;
  time: string;
  covers: number;
  status: ReservationStatus;
  tableName: string | null;
  billAmountDZD: number | null;
  specialRequests: string | null;
  orders: Array<{
    id: string;
    status: string;
    totalAmountDZD: number;
  }>;
}

async function requireAdminSupport() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Non authentifié.");
  }
  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    throw new Error("Accès réservé au support / administration.");
  }
  return session.user;
}

export async function lookupReservationByReferenceAction(referenceInput: string): Promise<{
  success: boolean;
  data?: SupportReservationDossier;
  error?: string;
}> {
  try {
    await requireAdminSupport();
    const cleaned = referenceInput.trim();
    if (!cleaned) {
      return { success: false, error: "Saisissez un numéro de réservation (ex: GR-8F2K9P)." };
    }

    const found = await prisma.reservation.findFirst({
      where: {
        referenceNumber: {
          equals: cleaned,
          mode: "insensitive",
        },
      },
      include: {
        restaurant: { select: { name: true, slug: true } },
        table: { select: { name: true } },
        orders: {
          select: { id: true, status: true, totalAmountDZD: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!found) {
      return {
        success: false,
        error: `Aucune réservation trouvée pour la référence "${cleaned}".`,
      };
    }

    return {
      success: true,
      data: {
        id: found.id,
        referenceNumber: found.referenceNumber,
        restaurantId: found.restaurantId,
        restaurantName: found.restaurant.name,
        restaurantSlug: found.restaurant.slug,
        guestName: found.guestName,
        guestPhone: found.guestPhone,
        guestEmail: found.guestEmail,
        date: found.date.toISOString(),
        time: found.time,
        covers: found.covers,
        status: found.status,
        tableName: found.table?.name ?? null,
        billAmountDZD: found.billAmountDZD,
        specialRequests: found.specialRequests,
        orders: found.orders,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la recherche.",
    };
  }
}

export async function adminUpdateReservationByReferenceAction(input: {
  reservationId: string;
  status: ReservationStatus;
  specialRequests?: string | null;
}): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  try {
    await requireAdminSupport();

    const existing = await prisma.reservation.findUnique({
      where: { id: input.reservationId },
      select: { id: true, referenceNumber: true },
    });

    if (!existing) {
      return { success: false, error: "Réservation introuvable." };
    }

    const now = new Date();
    await prisma.reservation.update({
      where: { id: input.reservationId },
      data: {
        status: input.status,
        ...(input.specialRequests !== undefined
          ? { specialRequests: input.specialRequests?.trim() || null }
          : {}),
        ...(input.status === "SEATED" ? { seatedAt: now } : {}),
        ...(input.status === "COMPLETED" ? { completedAt: now } : {}),
        ...(input.status === "CANCELLED_BY_CUSTOMER" ||
        input.status === "CANCELLED_BY_RESTAURANT"
          ? { cancelledAt: now }
          : {}),
      },
    });

    revalidatePath("/admin/activity");
    revalidatePath("/pro");
    revalidatePath("/pro/reservations");
    revalidatePath(`/reservation/${existing.referenceNumber}`);
    revalidatePath(`/reservation/${existing.referenceNumber}/pass`);

    return {
      success: true,
      message: `Réservation ${existing.referenceNumber} mise à jour (${input.status}).`,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible de mettre à jour la réservation.",
    };
  }
}
