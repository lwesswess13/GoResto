"use server";

import crypto from "crypto";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sanitizeText, generateGuestAccessToken } from "@/lib/security-guards";
import { checkRateLimit } from "@/lib/rate-limit";
import { ReservationStatus } from "@prisma/client";

function generateRefCode(prefix = "GR"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = `${prefix}-`;
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(bytes[i] % chars.length);
  }
  return code;
}

// =====================================================================
// 1. ROULETTE GASTRONOMIQUE « EL DESTIN »
// =====================================================================

const SpinElDestinSchema = z
  .object({
    wilayaCode: z.string().max(10).optional(),
    maxPriceRange: z.number().int().min(1).max(4).optional(),
    ambiance: z.string().max(40).optional(),
  })
  .strict();

export async function spinElDestinAction(
  rawInput: z.infer<typeof SpinElDestinSchema>
) {
  const parsed = SpinElDestinSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false as const, error: "Filtres invalides." };
  }

  const { wilayaCode, maxPriceRange, ambiance } = parsed.data;

  const candidates = await prisma.restaurant.findMany({
    where: {
      status: "ACTIVE",
      ...(maxPriceRange ? { priceRange: { lte: maxPriceRange } } : {}),
      ...(wilayaCode
        ? { commune: { wilayaCode } }
        : {}),
      ...(ambiance
        ? {
            OR: [
              { descriptionFr: { contains: ambiance, mode: "insensitive" } },
              { name: { contains: ambiance, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      commune: { include: { wilaya: true } },
      photos: { take: 1, orderBy: { sortOrder: "asc" } },
    },
    take: 24,
  });

  // Fallback sur tous les restos actifs si le filtre est trop restrictif
  const pool =
    candidates.length > 0
      ? candidates
      : await prisma.restaurant.findMany({
          where: { status: "ACTIVE" },
          include: {
            commune: { include: { wilaya: true } },
            photos: { take: 1, orderBy: { sortOrder: "asc" } },
          },
          take: 24,
        });

  if (pool.length === 0) {
    return {
      success: false as const,
      error: "Aucun établissement actif disponible pour le moment.",
    };
  }

  const winnerIdx = crypto.randomInt(0, pool.length);
  const winner = pool[winnerIdx];
  const privilegeCode = generateRefCode("DESTIN");

  // Proposer un créneau dans les 2 prochaines heures
  const now = new Date();
  const nextSlotHour = Math.min(22, Math.max(19, now.getHours() + 1));
  const suggestedSlot = `${String(nextSlotHour).padStart(2, "0")}:30`;

  return {
    success: true as const,
    wheelCandidates: pool.slice(0, 8).map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
    })),
    winner: {
      id: winner.id,
      name: winner.name,
      slug: winner.slug,
      commune: winner.commune.nameFr,
      wilaya: winner.commune.wilaya.nameFr,
      priceRange: winner.priceRange,
      averageRating: winner.averageRating,
      photoUrl: winner.photos[0]?.url ?? null,
      suggestedSlot,
      privilegeCode,
      privilegeLabel: "Café ou thé gourmand offert sur présentation du code",
    },
  };
}

// =====================================================================
// 2. PASSEPORT GOURMAND DZ & BADGES DE WILAYAS
// =====================================================================

function resolveExplorationRank(stampsCount: number): string {
  if (stampsCount >= 12) return "CRITIQUE_OR";
  if (stampsCount >= 6) return "GOURMET";
  if (stampsCount >= 2) return "EXPLORATEUR";
  return "NOVICE";
}

export async function syncMyPassportAction() {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false as const, error: "Connectez-vous pour ouvrir votre Passeport." };
  }

  const userId = session.user.id;

  const completedReservations = await prisma.reservation.findMany({
    where: {
      userId,
      status: { in: ["COMPLETED", "SEATED"] },
    },
    include: {
      restaurant: {
        include: {
          commune: true,
        },
      },
    },
    orderBy: { date: "desc" },
  });

  const passport = await prisma.$transaction(async (tx) => {
    let p = await tx.userPassport.findUnique({
      where: { userId },
      include: { stamps: true, unlockedBadges: true },
    });

    if (!p) {
      p = await tx.userPassport.create({
        data: { userId },
        include: { stamps: true, unlockedBadges: true },
      });
    }

    const existingCommuneKeys = new Set(
      p.stamps.map((s) => `${s.wilayaCode}:${s.communeName.toLowerCase()}`)
    );

    for (const res of completedReservations) {
      const communeName = res.restaurant.commune.nameFr;
      const wilayaCode = res.restaurant.commune.wilayaCode;
      const key = `${wilayaCode}:${communeName.toLowerCase()}`;
      if (!existingCommuneKeys.has(key)) {
        existingCommuneKeys.add(key);
        await tx.passportStamp.create({
          data: {
            passportId: p.id,
            communeName,
            wilayaCode,
            visitedAt: res.completedAt ?? res.date,
          },
        });
      }
    }

    const updatedStamps = await tx.passportStamp.findMany({
      where: { passportId: p.id },
      orderBy: { visitedAt: "desc" },
    });

    const newRank = resolveExplorationRank(updatedStamps.length);
    if (
      updatedStamps.length !== p.stampsCount ||
      newRank !== p.explorationRank
    ) {
      await tx.userPassport.update({
        where: { id: p.id },
        data: {
          stampsCount: updatedStamps.length,
          explorationRank: newRank,
        },
      });
    }

    // Attribution automatique des badges
    const existingBadges = new Set(p.unlockedBadges.map((b) => b.badgeCode));
    const toAward: string[] = [];

    if (completedReservations.length >= 3 && !existingBadges.has("CHASSEUR_BOUREK")) {
      toAward.push("CHASSEUR_BOUREK");
    }
    if (
      completedReservations.some((r) => {
        const hour = Number(r.time.split(":")[0]);
        return Number.isFinite(hour) && hour >= 22;
      }) &&
      !existingBadges.has("NOCTAMBULE_ALGER")
    ) {
      toAward.push("NOCTAMBULE_ALGER");
    }
    if (updatedStamps.length >= 5 && !existingBadges.has("AMBASSADEUR_DZ")) {
      toAward.push("AMBASSADEUR_DZ");
    }

    for (const badgeCode of toAward) {
      await tx.userBadge.create({
        data: { passportId: p.id, badgeCode },
      });
    }

    return tx.userPassport.findUniqueOrThrow({
      where: { id: p.id },
      include: {
        stamps: { orderBy: { visitedAt: "desc" } },
        unlockedBadges: { orderBy: { awardedAt: "desc" } },
      },
    });
  });

  revalidatePath("/decouvrir");
  revalidatePath("/account");
  return { success: true as const, data: passport };
}

// =====================================================================
// 3. CARTES SECRÈTES & TABLES CACHÉES
// =====================================================================

const ClaimSecretDropSchema = z
  .object({
    dropId: z.string().uuid(),
    accessCode: z.string().max(40).optional(),
  })
  .strict();

export async function claimSecretDropAction(
  rawInput: z.infer<typeof ClaimSecretDropSchema>
) {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false as const,
      error: "Connectez-vous pour débloquer une Table Secrète.",
    };
  }

  const parsed = ClaimSecretDropSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false as const, error: "Requête invalide." };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, phone: true, email: true },
  });
  if (!user) {
    return { success: false as const, error: "Compte introuvable." };
  }

  try {
    const reservationRef = await prisma.$transaction(async (tx) => {
      const drop = await tx.secretTableDrop.findUnique({
        where: { id: parsed.data.dropId },
      });

      if (!drop) throw new Error("Table secrète introuvable.");
      if (drop.isClaimed) throw new Error("Cette table secrète vient déjà d'être réservée.");
      if (drop.expiresAt < new Date()) throw new Error("Cette offre secrète a expiré.");

      if (drop.accessCode) {
        const provided = (parsed.data.accessCode ?? "").trim().toUpperCase();
        if (provided !== drop.accessCode.trim().toUpperCase()) {
          throw new Error("Mot de passe secret incorrect.");
        }
      }

      const claimed = await tx.secretTableDrop.updateMany({
        where: { id: drop.id, isClaimed: false },
        data: { isClaimed: true, claimedById: user.id },
      });
      if (claimed.count !== 1) {
        throw new Error("Cette table secrète vient déjà d'être réservée.");
      }

      const ref = generateRefCode("SECRET");
      const { tokenHash } = generateGuestAccessToken();
      await tx.reservation.create({
        data: {
          referenceNumber: ref,
          guestAccessTokenHash: tokenHash,
          restaurantId: drop.restaurantId,
          userId: user.id,
          guestName: user.name || "Membre GoResto",
          guestPhone: user.phone || "+213550000000",
          guestEmail: user.email,
          date: drop.availableDate,
          time: drop.timeSlot,
          covers: drop.guestsCount,
          status: ReservationStatus.CONFIRMED,
          specialRequests: `Table Secrète : ${drop.title}`,
        },
      });

      return ref;
    });

    revalidatePath("/decouvrir");
    revalidatePath("/account/reservations");
    return {
      success: true as const,
      referenceNumber: reservationRef,
      message: `Table secrète verrouillée ! Référence : ${reservationRef}`,
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Impossible de réclamer la table.",
    };
  }
}

// =====================================================================
// 4. DROPS FLASH DE DERNIÈRE MINUTE (1-TAP)
// =====================================================================

const ClaimFlashDropSchema = z
  .object({
    restaurantId: z.string().uuid(),
    timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
    covers: z.number().int().min(1).max(8).default(2),
  })
  .strict();

export async function claimFlashDropAction(
  rawInput: z.infer<typeof ClaimFlashDropSchema>
) {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false as const,
      error: "Connectez-vous pour réserver un Drop Flash en 1 tap.",
    };
  }

  const parsed = ClaimFlashDropSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false as const, error: "Créneau invalide." };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, phone: true, email: true },
  });
  if (!user) return { success: false as const, error: "Compte introuvable." };

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: parsed.data.restaurantId },
    select: { id: true, status: true },
  });
  if (!restaurant || restaurant.status !== "ACTIVE") {
    return { success: false as const, error: "Établissement indisponible." };
  }

  const ref = generateRefCode("FLASH");
  const { tokenHash } = generateGuestAccessToken();
  const today = new Date();

  await prisma.reservation.create({
    data: {
      referenceNumber: ref,
      guestAccessTokenHash: tokenHash,
      restaurantId: parsed.data.restaurantId,
      userId: user.id,
      guestName: user.name || "Membre GoResto",
      guestPhone: user.phone || "+213550000000",
      guestEmail: user.email,
      date: today,
      time: parsed.data.timeSlot,
      covers: parsed.data.covers,
      status: ReservationStatus.CONFIRMED,
      specialRequests: "Drop Flash Dernière Minute",
    },
  });

  revalidatePath("/decouvrir");
  revalidatePath("/account/reservations");
  return {
    success: true as const,
    referenceNumber: ref,
    message: `Table Flash confirmée pour ${parsed.data.timeSlot} (Réf: ${ref})`,
  };
}

// =====================================================================
// 5. LISTES COMMUNAUTAIRES CUISINÉES (STYLE LETTERBOXD)
// =====================================================================

const CreateCuratedListSchema = z
  .object({
    title: z.string().min(3).max(90),
    description: z.string().max(300).optional(),
    restaurantIds: z.array(z.string().uuid()).min(1).max(12),
    personalTip: z.string().max(180).optional(),
  })
  .strict();

export async function createCuratedListAction(
  rawInput: z.infer<typeof CreateCuratedListSchema>
) {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false as const, error: "Connectez-vous pour publier une liste." };
  }

  const parsed = CreateCuratedListSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Données de liste invalides.",
    };
  }

  const cleanTitle = sanitizeText(parsed.data.title, 90);
  const cleanDesc = parsed.data.description
    ? sanitizeText(parsed.data.description, 300)
    : null;
  const cleanTip = parsed.data.personalTip
    ? sanitizeText(parsed.data.personalTip, 180)
    : null;

  const created = await prisma.curatedList.create({
    data: {
      userId: session.user.id,
      title: cleanTitle,
      description: cleanDesc,
      isPublic: true,
      items: {
        create: parsed.data.restaurantIds.map((restaurantId) => ({
          restaurantId,
          personalTip: cleanTip,
        })),
      },
    },
  });

  revalidatePath("/decouvrir");
  return {
    success: true as const,
    listId: created.id,
    message: `Liste "${cleanTitle}" publiée !`,
  };
}

export async function likeCuratedListAction(listId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false as const, error: "Connectez-vous pour aimer une liste." };
  }
  if (!z.string().uuid().safeParse(listId).success) {
    return { success: false as const, error: "ID invalide." };
  }
  const rl = checkRateLimit(`like-list:${session.user.id}:${listId}`, {
    limit: 1,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return { success: false as const, error: "Vous avez déjà aimé cette liste récemment." };
  }
  const updated = await prisma.curatedList.update({
    where: { id: listId },
    data: { likesCount: { increment: 1 } },
    select: { likesCount: true },
  });
  revalidatePath("/decouvrir");
  return { success: true as const, likesCount: updated.likesCount };
}

export async function duplicateCuratedListAction(listId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false as const, error: "Connectez-vous pour dupliquer une liste." };
  }

  const source = await prisma.curatedList.findUnique({
    where: { id: listId },
    include: { items: true },
  });
  if (!source || (!source.isPublic && source.userId !== session.user.id)) {
    return { success: false as const, error: "Liste introuvable ou privée." };
  }

  await prisma.curatedList.create({
    data: {
      userId: session.user.id,
      title: `${source.title} (Ma copie)`,
      description: source.description,
      isPublic: true,
      items: {
        create: source.items.map((it) => ({
          restaurantId: it.restaurantId,
          personalTip: it.personalTip,
        })),
      },
    },
  });

  revalidatePath("/decouvrir");
  return { success: true as const, message: "Liste dupliquée dans votre collection !" };
}

// =====================================================================
// 7. MENU DÉCOUVERTE À L'AVEUGLE (BLIND BOOKING)
// =====================================================================

const BlindBookingSchema = z
  .object({
    wilayaCode: z.string().min(1).max(10),
    budgetPerPersonDZD: z.number().int().min(1000).max(20000),
    covers: z.number().int().min(1).max(8),
    timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
    preferences: z.string().max(240).optional(),
  })
  .strict();

export async function createBlindBookingAction(
  rawInput: z.infer<typeof BlindBookingSchema>
) {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false as const,
      error: "Connectez-vous pour réserver un Menu Découverte à l'Aveugle.",
    };
  }

  const parsed = BlindBookingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false as const, error: "Paramètres invalides." };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, phone: true, email: true },
  });
  if (!user) return { success: false as const, error: "Compte introuvable." };

  const maxPriceRange =
    parsed.data.budgetPerPersonDZD < 1500
      ? 1
      : parsed.data.budgetPerPersonDZD <= 3000
        ? 2
        : parsed.data.budgetPerPersonDZD <= 5000
          ? 3
          : 4;

  const pool = await prisma.restaurant.findMany({
    where: {
      status: "ACTIVE",
      priceRange: { lte: maxPriceRange },
      commune: { wilayaCode: parsed.data.wilayaCode },
    },
    include: { commune: true },
    take: 15,
  });

  const fallbackPool =
    pool.length > 0
      ? pool
      : await prisma.restaurant.findMany({
          where: { status: "ACTIVE" },
          include: { commune: true },
          take: 15,
        });

  if (fallbackPool.length === 0) {
    return { success: false as const, error: "Aucun établissement disponible." };
  }

  const chosen = fallbackPool[crypto.randomInt(0, fallbackPool.length)];
  const ref = generateRefCode("BLIND");
  const { tokenHash } = generateGuestAccessToken();
  const cleanPrefs = parsed.data.preferences
    ? sanitizeText(parsed.data.preferences, 240)
    : "Aucune allergie signalée";

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  await prisma.reservation.create({
    data: {
      referenceNumber: ref,
      guestAccessTokenHash: tokenHash,
      restaurantId: chosen.id,
      userId: user.id,
      guestName: user.name || "Explorateur GoResto",
      guestPhone: user.phone || "+213550000000",
      guestEmail: user.email,
      date: tomorrow,
      time: parsed.data.timeSlot,
      covers: parsed.data.covers,
      status: ReservationStatus.CONFIRMED,
      isBlindBooking: true,
      specialRequests: `Blind Booking (${parsed.data.budgetPerPersonDZD} DA/pers.) • ${cleanPrefs}`,
    },
  });

  revalidatePath("/decouvrir");
  revalidatePath("/account/reservations");
  return {
    success: true as const,
    referenceNumber: ref,
    revealHint: `Quartier : ${chosen.commune.nameFr} • Adresse exacte révélée 3h avant le repas (${parsed.data.timeSlot}).`,
  };
}

// =====================================================================
// 8. L'ADDITION MYSTÈRE (GAMIFICATION POST-REPAS)
// =====================================================================

const MYSTERY_REWARDS = [
  { label: "+150 points GoResto Club", points: 150 },
  { label: "Bon -500 DA sur votre prochaine table", points: 100 },
  { label: "Statut VIP GoResto 7 jours + 75 pts", points: 75 },
  { label: "Dessert ou café gourmand offert (+50 pts)", points: 50 },
] as const;

export async function scratchMysteryBillAction(referenceNumber: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      success: false as const,
      error: "Connectez-vous pour tenter l'Addition Mystère.",
    };
  }

  const reservation = await prisma.reservation.findUnique({
    where: { referenceNumber: referenceNumber.trim() },
    select: {
      id: true,
      userId: true,
      restaurantId: true,
      status: true,
      mysteryRewardClaimed: true,
      mysteryRewardLabel: true,
    },
  });

  if (!reservation) {
    return { success: false as const, error: "Réservation introuvable." };
  }
  if (!reservation.userId || reservation.userId !== session.user.id) {
    return { success: false as const, error: "Accès non autorisé." };
  }
  if (reservation.status !== "COMPLETED") {
    return {
      success: false as const,
      error: "L'Addition Mystère se débloque une fois votre repas terminé.",
    };
  }
  if (reservation.mysteryRewardClaimed && reservation.mysteryRewardLabel) {
    return {
      success: true as const,
      alreadyClaimed: true,
      rewardLabel: reservation.mysteryRewardLabel,
    };
  }

  const reward = MYSTERY_REWARDS[crypto.randomInt(0, MYSTERY_REWARDS.length)];

  try {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.reservation.updateMany({
        where: { id: reservation.id, mysteryRewardClaimed: false },
        data: {
          mysteryRewardClaimed: true,
          mysteryRewardLabel: reward.label,
        },
      });
      if (locked.count !== 1) {
        throw new Error("ALREADY_CLAIMED");
      }

      const pass = await tx.loyaltyPass.upsert({
        where: { userId: session.user.id! },
        update: { pointsBalance: { increment: reward.points } },
        create: {
          userId: session.user.id!,
          pointsBalance: reward.points,
        },
      });

      await tx.loyaltyHistory.create({
        data: {
          loyaltyPassId: pass.id,
          restaurantId: reservation.restaurantId,
          pointsDelta: reward.points,
          reason: `Addition Mystère (${referenceNumber}) : ${reward.label}`,
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "ALREADY_CLAIMED") {
      return {
        success: false as const,
        error: "Cette Addition Mystère a déjà été grattée.",
      };
    }
    throw err;
  }

  revalidatePath(`/reservation/${referenceNumber}/pass`);
  revalidatePath("/account/loyalty");
  revalidatePath("/decouvrir");

  return {
    success: true as const,
    alreadyClaimed: false,
    rewardLabel: reward.label,
  };
}
