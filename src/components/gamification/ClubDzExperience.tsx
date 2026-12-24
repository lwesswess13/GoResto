import prisma from "@/lib/prisma";
import { subDays } from "date-fns";
import { ALGIERS_WILAYA_CODE } from "@/lib/algiers";
import { ElDestinRoulette } from "@/components/gamification/ElDestinRoulette";
import {
  PassportGourmandCard,
  type PassportData,
} from "@/components/gamification/PassportGourmandCard";
import {
  SecretTablesSection,
  type SecretDropView,
} from "@/components/gamification/SecretTablesSection";
import {
  FlashDropsTicker,
  type FlashDropItem,
} from "@/components/gamification/FlashDropsTicker";
import {
  CuratedListsBoard,
  type CuratedListView,
} from "@/components/gamification/CuratedListsBoard";
import { GourmetQuestBanner } from "@/components/gamification/GourmetQuestBanner";
import { BlindBookingCard } from "@/components/gamification/BlindBookingCard";
import { MysteryBillScratchCard } from "@/components/gamification/MysteryBillScratchCard";

interface ClubDzExperienceProps {
  userId: string | null;
}

export async function ClubDzExperience({ userId }: ClubDzExperienceProps) {
  const [
    wilayas,
    activeRestaurants,
    secretDropsRaw,
    curatedListsRaw,
    userPassportRaw,
    recentCompletedRes,
    weeklyCompletedCount,
  ] = await Promise.all([
    prisma.wilaya.findMany({
      where: { code: ALGIERS_WILAYA_CODE },
      orderBy: { code: "asc" },
      select: { code: true, nameFr: true },
    }),
    prisma.restaurant.findMany({
      where: {
        status: "ACTIVE",
        commune: { wilayaCode: ALGIERS_WILAYA_CODE },
      },
      include: { commune: true },
      orderBy: { averageRating: "desc" },
      take: 18,
    }),
    prisma.secretTableDrop.findMany({
      where: {
        isClaimed: false,
        expiresAt: { gt: new Date() },
      },
      include: {
        restaurant: { include: { commune: true } },
      },
      orderBy: { expiresAt: "asc" },
      take: 6,
    }),
    prisma.curatedList.findMany({
      where: { isPublic: true },
      include: {
        user: { select: { name: true } },
        items: {
          include: {
            restaurant: { include: { commune: true } },
          },
        },
      },
      orderBy: [{ likesCount: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
    userId
      ? prisma.userPassport.findUnique({
          where: { userId },
          include: {
            stamps: { orderBy: { visitedAt: "desc" } },
            unlockedBadges: { orderBy: { awardedAt: "desc" } },
          },
        })
      : Promise.resolve(null),
    userId
      ? prisma.reservation.findFirst({
          where: {
            userId,
            status: "COMPLETED",
            mysteryRewardClaimed: false,
          },
          orderBy: { completedAt: "desc" },
          select: {
            referenceNumber: true,
            mysteryRewardLabel: true,
          },
        })
      : Promise.resolve(null),
    userId
      ? prisma.reservation.count({
          where: {
            userId,
            status: "COMPLETED",
            completedAt: { gte: subDays(new Date(), 7) },
          },
        })
      : Promise.resolve(0),
  ]);

  const initialPassport: PassportData | null = userPassportRaw
    ? {
        id: userPassportRaw.id,
        explorationRank: userPassportRaw.explorationRank,
        stampsCount: userPassportRaw.stampsCount,
        stamps: userPassportRaw.stamps.map((s) => ({
          id: s.id,
          communeName: s.communeName,
          wilayaCode: s.wilayaCode,
          visitedAt: s.visitedAt.toISOString(),
        })),
        unlockedBadges: userPassportRaw.unlockedBadges.map((b) => ({
          id: b.id,
          badgeCode: b.badgeCode,
          awardedAt: b.awardedAt.toISOString(),
        })),
      }
    : null;

  const secretDrops: SecretDropView[] = secretDropsRaw.map((d) => ({
    id: d.id,
    restaurantName: d.restaurant.name,
    communeName: d.restaurant.commune.nameFr,
    title: d.title,
    availableDate: d.availableDate.toISOString(),
    timeSlot: d.timeSlot,
    guestsCount: d.guestsCount,
    requiresCode: Boolean(d.accessCode),
  }));

  const flashDrops: FlashDropItem[] = activeRestaurants.slice(0, 3).map((r, i) => ({
    id: `flash-${r.id}`,
    restaurantId: r.id,
    restaurantName: r.name,
    communeName: r.commune.nameFr,
    timeSlot: ["20:30", "21:00", "21:30"][i] ?? "20:30",
    covers: i === 2 ? 4 : 2,
  }));

  const curatedLists: CuratedListView[] = curatedListsRaw.map((l) => ({
    id: l.id,
    title: l.title,
    description: l.description,
    likesCount: l.likesCount,
    authorName: l.user.name || "Gourmet GoResto",
    items: l.items.map((it) => ({
      id: it.id,
      restaurantId: it.restaurantId,
      restaurantName: it.restaurant.name,
      restaurantSlug: it.restaurant.slug,
      communeName: it.restaurant.commune.nameFr,
      personalTip: it.personalTip,
    })),
  }));

  const curatorMap = new Map<string, { name: string; totalLikes: number; listsCount: number }>();
  for (const list of curatedLists) {
    const cur = curatorMap.get(list.authorName) ?? {
      name: list.authorName,
      totalLikes: 0,
      listsCount: 0,
    };
    cur.totalLikes += list.likesCount;
    cur.listsCount += 1;
    curatorMap.set(list.authorName, cur);
  }
  const topCurators = Array.from(curatorMap.values())
    .sort((a, b) => b.totalLikes - a.totalLikes || b.listsCount - a.listsCount)
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <FlashDropsTicker drops={flashDrops} />

      {recentCompletedRes && (
        <MysteryBillScratchCard
          referenceNumber={recentCompletedRes.referenceNumber}
          initialRewardLabel={recentCompletedRes.mysteryRewardLabel}
        />
      )}

      <ElDestinRoulette wilayas={wilayas} />

      <GourmetQuestBanner completedThisWeek={weeklyCompletedCount} />

      <PassportGourmandCard
        isAuthenticated={Boolean(userId)}
        initialPassport={initialPassport}
      />

      <SecretTablesSection drops={secretDrops} />

      <BlindBookingCard wilayas={wilayas} />

      <CuratedListsBoard
        lists={curatedLists}
        availableRestaurants={activeRestaurants.map((r) => ({
          id: r.id,
          name: r.name,
          communeName: r.commune.nameFr,
        }))}
        topCurators={topCurators}
      />
    </div>
  );
}
