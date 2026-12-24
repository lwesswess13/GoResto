import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { MenuImportAiClient } from "@/components/pro/MenuImportAiClient";
import { Sparkles } from "lucide-react";

export default async function ImportMenuAiPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/dashboard/menu/import-ai");
  }

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: { restaurant: true },
  });

  if (!membership?.restaurant) {
    redirect("/devenir-partenaire");
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="border-b border-border pb-4">
          <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-[#F59E0B]" />
            <span>Import Express de Menu par Vision IA</span>
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Digitalisez la carte de {membership.restaurant.name} en 2 minutes depuis de simples photos.
          </p>
        </div>

        <MenuImportAiClient
          restaurantId={membership.restaurant.id}
          restaurantName={membership.restaurant.name}
        />
      </div>
    </div>
  );
}
