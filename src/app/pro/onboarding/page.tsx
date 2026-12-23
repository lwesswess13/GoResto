import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Store, ArrowRight } from "lucide-react";
import Link from "next/link";
import { OnboardingWizardClient } from "@/components/pro/OnboardingWizardClient";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";

export default async function ProOnboardingPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/pro/onboarding");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: true,
    },
  });

  if (!membership) {
    redirect("/devenir-partenaire");
  }

  const restaurant = membership.restaurant;

  if (restaurant.status === "ACTIVE" && restaurant.isOnboarded) {
    redirect("/pro");
  }

  if (restaurant.status === "ACTIVE" && !restaurant.isOnboarded) {
    return (
      <div className="min-h-[80vh] py-10 px-4 space-y-6">
        <div className="flex justify-center">
          <GoRestoLogo size="lg" />
        </div>
        <OnboardingWizardClient
          restaurant={{
            id: restaurant.id,
            name: restaurant.name,
            address: restaurant.address,
            phone: restaurant.phone,
            descriptionFr: restaurant.descriptionFr,
            defaultCapacity: restaurant.defaultCapacity,
            avgMealMinutes: restaurant.avgMealMinutes,
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 md:p-8 text-center space-y-6 shadow-sm">
        <div className="flex justify-center">
          <GoRestoLogo size="lg" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{restaurant.name}</h1>
          <p className="text-sm text-muted-foreground">
            Votre dossier d&apos;établissement est actuellement en cours de revue par notre équipe.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-4 text-left space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            État du dossier
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-amber-600 dark:text-amber-400">
            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            Statut : {restaurant.status}
          </div>
          <p className="text-xs text-muted-foreground">
            Dès validation par l&apos;administrateur, votre plan de salle tactile, module de caisse et visibilité publique seront activés.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/pro"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Accéder à l&apos;espace Pro <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
