import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { PromotionsManagerClient } from "@/components/pro/PromotionsManagerClient";

export default async function ProPromotionsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/promotions");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership) {
    redirect("/pro");
  }

  const promotions = await prisma.promotion.findMany({
    where: { restaurantId: membership.restaurantId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
          Offres & Promotions Exclusives
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          Attirez de nouveaux clients sur le catalogue GoResto avec des réductions visibles sur votre fiche.
        </p>
      </div>

      <PromotionsManagerClient
        restaurantId={membership.restaurantId}
        initialPromotions={promotions.map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
          discountType: p.discountType,
          discountValue: p.discountValue,
          minOrderDZD: p.minOrderDZD,
          isActive: p.isActive,
          validUntil: p.validUntil ? p.validUntil.toISOString() : null,
        }))}
      />
    </div>
  );
}
