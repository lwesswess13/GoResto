import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { HoursManagerClient } from "@/components/shared/HoursManagerClient";
import { Clock, AlertCircle } from "lucide-react";

export default async function ProHoursPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/hours");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          hours: {
            orderBy: { dayOfWeek: "asc" },
          },
        },
      },
    },
  });

  if (!membership) {
    return (
      <div className="p-8 text-center max-w-lg mx-auto bg-card border border-border rounded-2xl shadow-xs mt-12">
        <AlertCircle className="h-10 w-10 text-[#D94E28] mx-auto mb-3" />
        <h2 className="text-xl font-bold text-foreground mb-2">
          Aucun établissement rattaché
        </h2>
        <p className="text-sm text-muted-foreground">
          Votre compte n&apos;est lié à aucun restaurant actif.
        </p>
      </div>
    );
  }

  const { restaurant } = membership;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-5">
        <h1 className="text-2xl md:text-3xl font-extrabold text-[#242424] tracking-tight flex items-center gap-2.5">
          <Clock className="h-7 w-7 text-[#D94E28]" />
          <span>Horaires & Capacité du Service</span>
        </h1>
        <p className="text-xs text-[#777777] mt-1">
          {restaurant.name} • Ajustez vos plages de services midi/soir et votre capacité globale pour le calcul des créneaux.
        </p>
      </div>

      <HoursManagerClient
        restaurantId={restaurant.id}
        initialCapacity={restaurant.defaultCapacity}
        initialHours={restaurant.hours}
      />
    </div>
  );
}
