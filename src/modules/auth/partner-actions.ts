"use server";

import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { UserRole, AccountStatus, RestaurantStatus, MemberRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { sendTelegramAdminAlert } from "@/lib/notifications";

export type PartnerApplicationResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export type OnboardingResult = {
  success: boolean;
  error?: string;
};

// 1. Soumission du formulaire d'inscription partenaire (utilisé par PartnerApplicationForm.tsx)
export async function submitPartnerApplication(formData: FormData): Promise<PartnerApplicationResult> {
  try {
    const managerName = (formData.get("managerName") as string)?.trim();
    const managerEmail = (formData.get("managerEmail") as string)?.toLowerCase().trim();
    const managerPhone = (formData.get("managerPhone") as string)?.trim();
    const managerNationalId = (formData.get("managerNationalId") as string)?.trim();
    const password = formData.get("password") as string;

    const restaurantName = (formData.get("restaurantName") as string)?.trim();
    const legalBusinessName = (formData.get("legalBusinessName") as string)?.trim();
    const tradeRegisterNumber = (formData.get("tradeRegisterNumber") as string)?.trim();
    const address = (formData.get("address") as string)?.trim();
    const communeId = parseInt(formData.get("communeId") as string, 10);
    const restaurantPhone = (formData.get("restaurantPhone") as string)?.trim();
    const descriptionFr = (formData.get("descriptionFr") as string)?.trim() || `Restaurant ${restaurantName}`;

    const idCardUrl = formData.get("idCardUrl") as string;
    const tradeRegisterUrl = formData.get("tradeRegisterUrl") as string;

    if (
      !managerName ||
      !managerEmail ||
      !managerPhone ||
      !managerNationalId ||
      !password ||
      !restaurantName ||
      !legalBusinessName ||
      !tradeRegisterNumber ||
      !address ||
      isNaN(communeId)
    ) {
      return { success: false, error: "Veuillez remplir tous les champs obligatoires du dossier." };
    }

    if (!idCardUrl || !tradeRegisterUrl) {
      return {
        success: false,
        error: "La pièce d'identité du gérant et la photo du registre de commerce sont obligatoires.",
      };
    }

    const isAllowedDocUrl = (u: string) =>
      u.startsWith("/api/admin/kyb/") ||
      u.startsWith("/uploads/") ||
      u.startsWith("https://");
    if (!isAllowedDocUrl(idCardUrl) || !isAllowedDocUrl(tradeRegisterUrl)) {
      return { success: false, error: "URL de document justificatif invalide." };
    }

    if (password.length < 6) {
      return { success: false, error: "Le mot de passe doit contenir au moins 6 caractères." };
    }

    const existingUser = await prisma.user.findUnique({ where: { email: managerEmail } });
    if (existingUser) {
      return { success: false, error: "Cette adresse e-mail est déjà associée à un compte GoResto." };
    }

    const existingPhone = await prisma.user.findUnique({ where: { phone: managerPhone } });
    if (existingPhone) {
      return { success: false, error: "Ce numéro de téléphone est déjà associé à un compte GoResto." };
    }

    const existingRc = await prisma.restaurant.findFirst({
      where: { tradeRegisterNumber },
    });
    if (existingRc) {
      return { success: false, error: "Ce numéro de registre de commerce est déjà enregistré sur la plateforme." };
    }

    const commune = await prisma.commune.findUnique({
      where: { id: communeId },
      select: { wilayaCode: true },
    });
    if (!commune || commune.wilayaCode !== "16") {
      return {
        success: false,
        error: "Service actuellement ouvert uniquement aux établissements situés à Alger (16).",
      };
    }

    let baseSlug = restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    if (!baseSlug) baseSlug = "restaurant";
    let slug = baseSlug;
    let counter = 1;
    while (await prisma.restaurant.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name: managerName,
          email: managerEmail,
          phone: managerPhone,
          passwordHash,
          role: UserRole.RESTAURATEUR_OWNER,
          status: AccountStatus.PENDING_VERIFICATION,
        },
      });

      const newRestaurant = await tx.restaurant.create({
        data: {
          name: restaurantName,
          slug,
          descriptionFr,
          address,
          communeId,
          phone: restaurantPhone || managerPhone,
          email: managerEmail,
          status: RestaurantStatus.PENDING_REVIEW,
          legalBusinessName,
          tradeRegisterNumber,
          ownerFullName: managerName,
          ownerNationalIdNumber: managerNationalId,
          idCardDocumentUrl: idCardUrl,
          tradeRegisterDocumentUrl: tradeRegisterUrl,
        },
      });

      await tx.restaurantMember.create({
        data: {
          restaurantId: newRestaurant.id,
          userId: newUser.id,
          role: MemberRole.OWNER,
          canViewFinances: true,
          canManageMenu: true,
          canManagePhotos: true,
          canManageTables: true,
        },
      });
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");

    void sendTelegramAdminAlert({
      title: "Nouvelle demande partenaire",
      details: `${restaurantName} (${managerName} · ${managerPhone})`,
      adminPath: "/admin/restaurants",
    });

    return {
      success: true,
      message: "Votre dossier a été transmis avec succès à l'équipe GoResto. Il est en cours d'examen.",
    };
  } catch (err) {
    console.error("Erreur submitPartnerApplication:", err);
    return { success: false, error: "Une erreur inattendue est survenue lors de l'enregistrement." };
  }
}

// 2. Finalisation de l'onboarding pour un restaurant partenaire
export async function completeOnboardingAction(
  restaurantId: string,
  formData: FormData
): Promise<OnboardingResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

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
      return { success: false, error: "Permissions insuffisantes." };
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

    const descriptionFr = (formData.get("descriptionFr") as string)?.trim();
    const phone = (formData.get("phone") as string)?.trim();
    const defaultCapacity = parseInt(formData.get("defaultCapacity") as string, 10);
    const avgMealMinutes = parseInt(formData.get("avgMealMinutes") as string, 10) || 90;
    const lunchOpen = (formData.get("lunchOpen") as string) || "12:00";
    const lunchClose = (formData.get("lunchClose") as string) || "15:00";
    const dinnerOpen = (formData.get("dinnerOpen") as string) || "19:00";
    const dinnerClose = (formData.get("dinnerClose") as string) || "23:00";
    const closedDay = parseInt(formData.get("closedDay") as string, 10);

    const categoryName = (formData.get("categoryName") as string)?.trim();
    const dishName = (formData.get("dishName") as string)?.trim();
    const dishPrice = parseInt(formData.get("dishPrice") as string, 10);

    if (!descriptionFr || !phone || isNaN(defaultCapacity) || defaultCapacity <= 0) {
      return { success: false, error: "Veuillez renseigner tous les champs obligatoires du restaurant." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.restaurant.update({
        where: { id: restaurantId },
        data: {
          descriptionFr,
          phone,
          defaultCapacity,
          avgMealMinutes,
          isOnboarded: true,
        },
      });

      for (let day = 0; day <= 6; day++) {
        await tx.restaurantHour.upsert({
          where: {
            restaurantId_dayOfWeek: {
              restaurantId,
              dayOfWeek: day,
            },
          },
          update: {
            lunchOpen,
            lunchClose,
            dinnerOpen,
            dinnerClose,
            isClosed: day === closedDay,
          },
          create: {
            restaurantId,
            dayOfWeek: day,
            lunchOpen,
            lunchClose,
            dinnerOpen,
            dinnerClose,
            isClosed: day === closedDay,
          },
        });
      }

      if (categoryName && dishName && !isNaN(dishPrice)) {
        const category = await tx.menuCategory.create({
          data: {
            restaurantId,
            nameFr: categoryName,
            sortOrder: 1,
          },
        });

        await tx.menuItem.create({
          data: {
            categoryId: category.id,
            nameFr: dishName,
            priceDZD: dishPrice,
            isAvailable: true,
          },
        });
      }
    });

    revalidatePath("/pro");
    revalidatePath("/restaurant/[slug]");

    return { success: true };
  } catch (error) {
    console.error("Erreur completeOnboardingAction:", error);
    return { success: false, error: "Une erreur est survenue lors de l'enregistrement de l'assistant." };
  }
}
