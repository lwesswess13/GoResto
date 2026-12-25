"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";

export type ReviewActionResponse = {
  success: boolean;
  message?: string;
  error?: string;
};

export interface SubmitPostMealReviewInput {
  rating: number;
  foodRating: number;
  serviceRating: number;
  ambianceRating: number;
  priceQualityRating: number;
  comment: string;
  tags: string[];
  photos?: string[];
}

function clampRating(val: number): number {
  const rounded = Math.round(Number(val) || 5);
  return Math.min(5, Math.max(1, rounded));
}

async function recalculateRestaurantRatingTx(
  tx: Prisma.TransactionClient,
  restaurantId: string
) {
  const publishedReviews = await tx.review.findMany({
    where: {
      restaurantId,
      status: "PUBLISHED",
    },
    select: {
      rating: true,
    },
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
    where: { id: restaurantId },
    data: {
      averageRating,
      reviewsCount,
    },
  });

  return { averageRating, reviewsCount };
}

export async function submitPostMealReview(
  reservationId: string,
  data: SubmitPostMealReviewInput
): Promise<ReviewActionResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return {
        success: false,
        error: "Vous devez être connecté pour déposer un avis certifié.",
      };
    }

    const cleanComment = (data.comment?.trim() || "").slice(0, 2000);
    if (cleanComment.length < 10) {
      return {
        success: false,
        error: "Votre commentaire doit contenir au moins 10 caractères.",
      };
    }

    const foodRating = clampRating(data.foodRating);
    const serviceRating = clampRating(data.serviceRating);
    const ambianceRating = clampRating(data.ambianceRating);
    const priceQualityRating = clampRating(data.priceQualityRating);
    const computedGlobal =
      data.rating && data.rating >= 1 && data.rating <= 5
        ? clampRating(data.rating)
        : clampRating(
            (foodRating + serviceRating + ambianceRating + priceQualityRating) /
              4
          );

    const cleanTags = Array.isArray(data.tags)
      ? data.tags.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 6)
      : [];

    const cleanPhotos = Array.isArray(data.photos)
      ? data.photos
          .map((p) => p.trim())
          .filter(
            (p) =>
              p.startsWith("/uploads/") ||
              p.startsWith("https://") ||
              p.startsWith("http://")
          )
          .slice(0, 5)
      : [];

    const result = await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: {
          review: true,
          orders: { select: { status: true } },
          restaurant: {
            select: { id: true, slug: true, name: true },
          },
        },
      });

      if (!reservation) {
        throw new Error("Réservation introuvable.");
      }

      if (reservation.userId !== session.user.id) {
        throw new Error(
          "Cette réservation n'est pas rattachée à votre compte client."
        );
      }

      const isPaidInPos = reservation.orders.some((o) => o.status === "PAID");
      if (reservation.status !== "COMPLETED" && !isPaidInPos) {
        throw new Error(
          "Seules les réservations honorées (COMPLETED) ou réglées en caisse (PAID) permettent de déposer un avis certifié."
        );
      }

      const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
      const visitDate = reservation.completedAt ?? reservation.date;
      if (Date.now() - visitDate.getTime() > FOURTEEN_DAYS_MS) {
        throw new Error(
          "Le délai de 14 jours suivant votre visite pour déposer un avis certifié est dépassé."
        );
      }

      if (reservation.review) {
        throw new Error(
          "Un avis certifié a déjà été enregistré pour ce repas."
        );
      }

      await tx.review.create({
        data: {
          reservationId: reservation.id,
          restaurantId: reservation.restaurantId,
          userId: session.user.id,
          rating: computedGlobal,
          foodRating,
          serviceRating,
          ambianceRating,
          priceQualityRating,
          comment: cleanComment,
          tags: cleanTags,
          photos: cleanPhotos,
          status: "PUBLISHED",
        },
      });

      await recalculateRestaurantRatingTx(tx, reservation.restaurantId);

      return reservation.restaurant;
    });

    revalidatePath("/account/reservations");
    revalidatePath(`/restaurant/${result.slug}`);
    revalidatePath("/restaurants");
    revalidatePath("/pro");
    revalidatePath("/admin/reviews");

    return {
      success: true,
      message: `Merci ! Votre avis certifié pour ${result.name} a été publié avec succès.`,
    };
  } catch (error) {
    console.error("Erreur submitPostMealReview:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer votre avis pour le moment.",
    };
  }
}

export async function replyToReview(
  reviewId: string,
  replyText: string
): Promise<ReviewActionResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const cleanReply = replyText?.trim();
    if (!cleanReply || cleanReply.length < 5) {
      return {
        success: false,
        error: "La réponse doit contenir au moins 5 caractères.",
      };
    }

    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      include: {
        restaurant: {
          include: {
            members: {
              where: { userId: session.user.id },
            },
          },
        },
      },
    });

    if (!review) {
      return { success: false, error: "Avis introuvable." };
    }

    const member = review.restaurant.members[0];
    const isSuperAdmin =
      session.user.role === "SUPER_ADMIN" || session.user.role === "ADMIN";
    const isAuthorizedPro =
      member && (member.role === "OWNER" || member.role === "MANAGER");

    if (!isAuthorizedPro && !isSuperAdmin) {
      return {
        success: false,
        error:
          "Seul le propriétaire (OWNER) ou le gérant (MANAGER) de l'établissement peut publier une réponse officielle.",
      };
    }

    await prisma.review.update({
      where: { id: reviewId },
      data: {
        restaurantReply: cleanReply,
        repliedAt: new Date(),
      },
    });

    revalidatePath(`/restaurant/${review.restaurant.slug}`);
    revalidatePath("/pro");
    revalidatePath("/admin/reviews");

    return {
      success: true,
      message: "Votre réponse officielle a été publiée sous l'avis du client.",
    };
  } catch (error) {
    console.error("Erreur replyToReview:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de l'enregistrement de votre réponse.",
    };
  }
}

export async function moderateReviewStatus(
  reviewId: string,
  status: "PUBLISHED" | "FLAGGED" | "REJECTED"
): Promise<ReviewActionResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Non authentifié." };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    });

    if (user?.role !== "ADMIN" && user?.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Accès refusé. Privilèges d'administration GoResto requis.",
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const review = await tx.review.update({
        where: { id: reviewId },
        data: { status },
        include: {
          restaurant: {
            select: { id: true, slug: true, name: true },
          },
        },
      });

      await recalculateRestaurantRatingTx(tx, review.restaurantId);

      return review;
    });

    revalidatePath("/admin/reviews");
    revalidatePath(`/restaurant/${updated.restaurant.slug}`);
    revalidatePath("/restaurants");

    return {
      success: true,
      message: `Statut de l'avis mis à jour (${status}) et moyenne recalculée pour ${updated.restaurant.name}.`,
    };
  } catch (error) {
    console.error("Erreur moderateReviewStatus:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la modération de l'avis.",
    };
  }
}
