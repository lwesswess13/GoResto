import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ProPhotoManagerClient } from "@/components/shared/ProPhotoManagerClient";
import { Camera, ShieldCheck, AlertCircle } from "lucide-react";

export default async function ProPhotosPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pro/photos");

  const membership = await prisma.restaurantMember.findFirst({
    where: { userId: session.user.id },
    include: {
      restaurant: {
        include: {
          photos: {
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });

  if (!membership) {
    return (
      <div className="p-8 text-center bg-[var(--card)] border border-[var(--border)] rounded-2xl">
        <AlertCircle className="h-8 w-8 text-[#D94E28] mx-auto mb-2" />
        <p className="text-sm">Aucun établissement rattaché.</p>
      </div>
    );
  }

  const { restaurant } = membership;

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      <div className="border-b border-[var(--border)] pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Camera className="h-7 w-7 text-[#D94E28]" />
            <span>Galerie & Photographies</span>
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Gérez les visuels de votre restaurant ({restaurant.name}).
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-1.5 rounded-xl text-emerald-500 text-xs font-bold">
          <ShieldCheck className="h-4 w-4" />
          <span>{restaurant.photos.length} photos en ligne (Min. 5 requis)</span>
        </div>
      </div>

      <ProPhotoManagerClient
        restaurantId={restaurant.id}
        initialPhotos={restaurant.photos.map((p) => ({
          id: p.id,
          url: p.url,
          altText: p.altText || "",
          isCover: p.isCover,
        }))}
      />
    </div>
  );
}
