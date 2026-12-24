"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { RestaurantStatus, ReviewStatus, AccountStatus, UserRole } from "@prisma/client";

export type AdminActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

async function verifySuperAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Non authentifié.");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true },
  });

  if (user?.role !== "SUPER_ADMIN" && user?.role !== "ADMIN") {
    throw new Error("Permissions administrateur requises.");
  }

  return user;
}

// 1. Modération d'un avis client
export async function moderateReview(
  reviewId: string,
  newStatus: ReviewStatus
): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    const review = await prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: { status: newStatus },
        include: { restaurant: true },
      });

      const publishedReviews = await tx.review.findMany({
        where: { restaurantId: updated.restaurantId, status: "PUBLISHED" },
        select: { rating: true },
      });
      const reviewsCount = publishedReviews.length;
      const averageRating =
        reviewsCount > 0
          ? Number(
              (
                publishedReviews.reduce((acc, r) => acc + r.rating, 0) /
                reviewsCount
              ).toFixed(2)
            )
          : 0;

      await tx.restaurant.update({
        where: { id: updated.restaurantId },
        data: { averageRating, reviewsCount },
      });

      return updated;
    });

    revalidatePath("/admin/reviews");
    revalidatePath("/admin");
    if (review.restaurant?.slug) {
      revalidatePath(`/restaurant/${review.restaurant.slug}`);
    }

    return {
      success: true,
      message: `Avis mis à jour avec le statut : ${newStatus}.`,
    };
  } catch (error) {
    console.error("Erreur moderateReview:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la modération de l'avis.",
    };
  }
}

// 2. Approbation / Réactivation d'un restaurant (efface le motif de suspension)
export async function approveRestaurantAction(restaurantId: string): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    const restaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: RestaurantStatus.ACTIVE,
        rejectionReason: null,
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");
    revalidatePath("/restaurants");
    revalidatePath(`/restaurant/${restaurant.slug}`);
    revalidatePath("/pro");
    return { success: true, message: `"${restaurant.name}" est maintenant actif.` };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la validation du restaurant.",
    };
  }
}

// 3. Suspension d'un restaurant AVEC message personnalisé affiché dans son cockpit /pro
export async function suspendRestaurantAction(
  restaurantId: string,
  reason?: string
): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    const cleanReason = reason?.trim() || "Établissement suspendu par l'administration GoResto.";

    const restaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: RestaurantStatus.SUSPENDED,
        rejectionReason: cleanReason,
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");
    revalidatePath("/restaurants");
    revalidatePath(`/restaurant/${restaurant.slug}`);
    revalidatePath("/pro");
    return { success: true, message: `"${restaurant.name}" suspendu avec message.` };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suspension du restaurant.",
    };
  }
}

// 4. Rejet d'un restaurant
export async function rejectRestaurantAction(
  restaurantId: string,
  reason?: string
): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: RestaurantStatus.DRAFT,
        rejectionReason: reason?.trim() || null,
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");
    return { success: true, message: reason ? `Refusé : ${reason}` : "Établissement rejeté." };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du rejet du restaurant.",
    };
  }
}

// 5. Mise à jour générique du statut d'un restaurant
export async function updateRestaurantStatus(
  restaurantId: string,
  newStatus: RestaurantStatus,
  reason?: string
): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    const restaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: newStatus,
        ...(newStatus === RestaurantStatus.ACTIVE ? { rejectionReason: null } : {}),
        ...(reason !== undefined ? { rejectionReason: reason.trim() || null } : {}),
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/restaurants");
    revalidatePath(`/restaurant/${restaurant.slug}`);
    revalidatePath("/restaurants");
    revalidatePath("/pro");

    return {
      success: true,
      message: `Statut de "${restaurant.name}" mis à jour : ${newStatus}.`,
    };
  } catch (error) {
    console.error("Erreur updateRestaurantStatus:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la modification du statut.",
    };
  }
}

// 6. Validation ou rejet complet du dossier KYB partenaire
export async function reviewPartnerApplication(
  restaurantId: string,
  decision: "APPROVE" | "REJECT",
  rejectionReason?: string
): Promise<AdminActionResult> {
  try {
    await verifySuperAdmin();

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        members: {
          include: { user: true },
        },
      },
    });

    if (!restaurant) return { success: false, error: "Restaurant introuvable." };

    if (decision === "APPROVE") {
      await prisma.$transaction([
        prisma.restaurant.update({
          where: { id: restaurantId },
          data: {
            status: RestaurantStatus.ACTIVE,
            rejectionReason: null,
          },
        }),
        prisma.user.updateMany({
          where: {
            id: {
              in: restaurant.members.map((m) => m.userId),
            },
          },
          data: {
            status: AccountStatus.ACTIVE,
          },
        }),
      ]);

      revalidatePath("/admin");
      revalidatePath("/admin/restaurants");
      revalidatePath("/restaurants");
      revalidatePath("/pro");
      return { success: true, message: `Dossier approuvé ! "${restaurant.name}" est désormais actif.` };
    } else {
      const cleanReason =
        rejectionReason?.trim() || "Dossier refusé / non conforme par l'administration.";

      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: {
          status: RestaurantStatus.SUSPENDED,
          rejectionReason: cleanReason,
        },
      });

      revalidatePath("/admin");
      revalidatePath("/admin/restaurants");
      revalidatePath("/pro");
      return { success: true, message: `Dossier refusé pour "${restaurant.name}". (${cleanReason})` };
    }
  } catch (err) {
    console.error("Erreur reviewPartnerApplication:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur lors du traitement de la décision.",
    };
  }
}

// 7. Gestion des utilisateurs (Suspension / Réactivation / Changement de rôle)
export async function updateUserAccountStatusAction(
  userId: string,
  status: AccountStatus
): Promise<AdminActionResult> {
  try {
    const admin = await verifySuperAdmin();
    if (admin.id === userId && status !== AccountStatus.ACTIVE) {
      return { success: false, error: "Vous ne pouvez pas suspendre votre propre compte." };
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
      select: { email: true, name: true },
    });

    revalidatePath("/admin/users");
    revalidatePath("/admin");
    return {
      success: true,
      message: `Compte ${updated.email || updated.name} -> ${status}.`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour du compte.",
    };
  }
}

export async function updateUserRoleAction(
  userId: string,
  role: UserRole
): Promise<AdminActionResult> {
  try {
    const admin = await verifySuperAdmin();
    if (admin.role !== UserRole.SUPER_ADMIN) {
      return {
        success: false,
        error: "Seul un SUPER_ADMIN peut modifier le rôle des utilisateurs.",
      };
    }
    if (admin.id === userId && role !== UserRole.SUPER_ADMIN && role !== UserRole.ADMIN) {
      return { success: false, error: "Vous ne pouvez pas retirer vos propres droits admin." };
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { email: true, name: true },
    });

    revalidatePath("/admin/users");
    return {
      success: true,
      message: `Rôle de ${updated.email || updated.name} -> ${role}.`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du changement de rôle.",
    };
  }
}
