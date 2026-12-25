"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export type OnboardingResult = {
  success: boolean;
  error?: string;
};

export async function completeOnboardingAction(
  restaurantId: string,
  formData: FormData
): Promise<OnboardingResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Session expirée. Veuillez vous reconnecter." };
    }

    // 1. Vérification d'accès (OWNER uniquement ou SUPER_ADMIN) & statut KYB
    const [membership, restaurant] = await Promise.all([
      prisma.restaurantMember.findFirst({
        where: {
          restaurantId,
          userId: session.user.id,
          role: "OWNER",
        },
      }),
      prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { status: true },
      }),
    ]);

    if (!restaurant) {
      return { success: false, error: "Établissement introuvable." };
    }

    if (!membership && session.user.role !== "SUPER_ADMIN") {
      return { success: false, error: "Permissions insuffisantes : action réservée au propriétaire." };
    }

    if (
      session.user.role !== "SUPER_ADMIN" &&
      (restaurant.status === "PENDING_REVIEW" || restaurant.status === "SUSPENDED")
    ) {
      return {
        success: false,
        error: "Votre établissement doit d'abord être validé par l'administration GoResto.",
      };
    }

    // 2. Récupération des données
    const descriptionFr = (formData.get("descriptionFr") as string)?.trim();
    const phone = (formData.get("phone") as string)?.trim();
    const defaultCapacity = parseInt(formData.get("defaultCapacity") as string, 10);
    const avgMealMinutes = parseInt(formData.get("avgMealMinutes") as string, 10) || 90;
    const lunchOpen = (formData.get("lunchOpen") as string) || "12:00";
    const lunchClose = (formData.get("lunchClose") as string) || "15:00";
    const dinnerOpen = (formData.get("dinnerOpen") as string) || "19:00";
    const dinnerClose = (formData.get("dinnerClose") as string) || "23:00";
    const closedDay = parseInt(formData.get("closedDay") as string, 10);

    // Photos : validation du minimum de 5 photos
    const photoUrlsJson = formData.get("photoUrls") as string;
    let photoUrls: string[] = [];
    try {
      const rawUrls: unknown = JSON.parse(photoUrlsJson || "[]");
      if (Array.isArray(rawUrls)) {
        photoUrls = rawUrls.filter(
          (u): u is string =>
            typeof u === "string" &&
            (u.startsWith("/uploads/") ||
              u.startsWith("https://") ||
              u.startsWith("http://"))
        );
      }
    } catch {
      photoUrls = [];
    }

    if (!Array.isArray(photoUrls) || photoUrls.length < 5) {
      return {
        success: false,
        error: `Vous devez ajouter au minimum 5 photos de votre établissement (actuellement : ${photoUrls.length}/5).`,
      };
    }

    // Premier plat du menu
    const categoryName = (formData.get("categoryName") as string)?.trim();
    const dishName = (formData.get("dishName") as string)?.trim();
    const dishPrice = parseInt(formData.get("dishPrice") as string, 10);

    if (!descriptionFr || !phone || isNaN(defaultCapacity) || defaultCapacity <= 0) {
      return {
        success: false,
        error: "Veuillez renseigner une description, un numéro de téléphone et une capacité valides.",
      };
    }

    // 3. Mise à jour des informations d'onboarding (sans modifier le statut administratif)
    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        descriptionFr,
        phone,
        defaultCapacity,
        avgMealMinutes,
        isOnboarded: true,
      },
    });

    // 4. Enregistrement des 5 photos minimum dans RestaurantPhoto
    await prisma.restaurantPhoto.deleteMany({
      where: { restaurantId },
    });

    const photosData = photoUrls.map((url, index) => ({
      restaurantId,
      url,
      altText: `Photo ${index + 1} du restaurant`,
      isCover: index === 0, // La 1ère photo devient la couverture
      sortOrder: index,
    }));

    await prisma.restaurantPhoto.createMany({
      data: photosData,
    });

    // 5. Initialisation des 7 jours d'horaires
    await prisma.restaurantHour.deleteMany({
      where: { restaurantId },
    });

    const hoursData = [];
    for (let day = 0; day <= 6; day++) {
      hoursData.push({
        restaurantId,
        dayOfWeek: day,
        lunchOpen,
        lunchClose,
        dinnerOpen,
        dinnerClose,
        isClosed: day === closedDay,
      });
    }

    await prisma.restaurantHour.createMany({
      data: hoursData,
    });

    // 6. Création de la première catégorie et plat
    if (categoryName && dishName && !isNaN(dishPrice) && dishPrice > 0) {
      let category = await prisma.menuCategory.findFirst({
        where: {
          restaurantId,
          nameFr: categoryName,
        },
      });

      if (!category) {
        category = await prisma.menuCategory.create({
          data: {
            restaurantId,
            nameFr: categoryName,
            sortOrder: 1,
          },
        });
      }

      await prisma.menuItem.create({
        data: {
          categoryId: category.id,
          nameFr: dishName,
          priceDZD: dishPrice,
          isAvailable: true,
        },
      });
    }

    revalidatePath("/pro");
    revalidatePath(`/restaurant/[slug]`);

    return { success: true };
  } catch (error: unknown) {
    console.error("Erreur completeOnboardingAction:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de l'enregistrement de l'assistant.",
    };
  }
}
