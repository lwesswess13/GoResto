"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type HoursActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function updateRestaurantHours(
  restaurantId: string,
  defaultCapacity: number,
  hoursData: {
    dayOfWeek: number;
    isClosed: boolean;
    lunchOpen: string | null;
    lunchClose: string | null;
    dinnerOpen: string | null;
    dinnerClose: string | null;
  }[]
): Promise<HoursActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        members: { where: { userId: session.user.id } },
      },
    });

    if (!restaurant) {
      return { success: false, error: "Restaurant introuvable." };
    }

    const userRole = session.user.role;
    if (userRole !== "SUPER_ADMIN" && restaurant.members.length === 0) {
      return { success: false, error: "Accès refusé pour cet établissement." };
    }

    if (defaultCapacity < 5 || defaultCapacity > 1000) {
      return { success: false, error: "La capacité doit être comprise entre 5 et 1000 places." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.restaurant.update({
        where: { id: restaurantId },
        data: { defaultCapacity },
      });

      for (const day of hoursData) {
        await tx.restaurantHour.upsert({
          where: {
            restaurantId_dayOfWeek: {
              restaurantId,
              dayOfWeek: day.dayOfWeek,
            },
          },
          update: {
            isClosed: day.isClosed,
            lunchOpen: day.isClosed ? null : day.lunchOpen,
            lunchClose: day.isClosed ? null : day.lunchClose,
            dinnerOpen: day.isClosed ? null : day.dinnerOpen,
            dinnerClose: day.isClosed ? null : day.dinnerClose,
          },
          create: {
            restaurantId,
            dayOfWeek: day.dayOfWeek,
            isClosed: day.isClosed,
            lunchOpen: day.isClosed ? null : day.lunchOpen,
            lunchClose: day.isClosed ? null : day.lunchClose,
            dinnerOpen: day.isClosed ? null : day.dinnerOpen,
            dinnerClose: day.isClosed ? null : day.dinnerClose,
          },
        });
      }
    });

    revalidatePath("/pro/hours");
    revalidatePath(`/restaurant/${restaurant.slug}`);

    return { success: true, message: "Horaires et capacité mis à jour avec succès." };
  } catch (error) {
    console.error("Erreur updateRestaurantHours:", error);
    return { success: false, error: "Une erreur est survenue lors de l'enregistrement." };
  }
}
