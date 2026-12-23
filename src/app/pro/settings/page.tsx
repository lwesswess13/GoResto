import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { RestaurantSettingsForm } from "@/components/pro/RestaurantSettingsForm";

export default async function ProSettingsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/settings");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: true,
    },
  });

  if (!membership) {
    redirect("/pro");
  }

  const { restaurant } = membership;
  const isOwner = membership.role === "OWNER";

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
          <Settings className="h-6 w-6 text-[#D94E28]" />
          <span>Paramètres de l&apos;Établissement</span>
        </h1>
        <p className="text-xs text-[var(--muted-foreground)] mt-1">
          {restaurant.name} • Coordonnées, règles de service, durée des repas et obligations de caisse.
        </p>
      </div>

      <RestaurantSettingsForm
        restaurantId={restaurant.id}
        isOwner={isOwner}
        initialData={{
          name: restaurant.name,
          phone: restaurant.phone,
          email: restaurant.email || "",
          address: restaurant.address,
          defaultCapacity: restaurant.defaultCapacity,
          minNoticeMinutes: restaurant.minNoticeMinutes,
          avgMealMinutes: restaurant.avgMealMinutes,
          isAutoConfirm: restaurant.isAutoConfirm,
          requirePaymentType: restaurant.requirePaymentType,
          kdsWarnMinutes: restaurant.kdsWarnMinutes,
          kdsUrgentMinutes: restaurant.kdsUrgentMinutes,
          hasClickAndCollect: restaurant.hasClickAndCollect,
          defaultPrepTimeMinutes: restaurant.defaultPrepTimeMinutes,
          requirePickupConfirmation: restaurant.requirePickupConfirmation,
        }}
      />
    </div>
  );
}
