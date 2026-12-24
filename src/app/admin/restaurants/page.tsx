import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import {
  AdminRestaurantsClient,
  AdminRestaurantDTO,
} from "@/components/admin/AdminRestaurantsClient";

export const dynamic = "force-dynamic";

export default async function AdminRestaurantsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin/restaurants");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const [restaurants, gmvByRestaurant] = await Promise.all([
    prisma.restaurant.findMany({
      include: {
        commune: { include: { wilaya: true } },
        members: {
          where: { role: "OWNER" },
          include: { user: true },
          take: 1,
        },
        _count: {
          select: {
            reservations: true,
            tables: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tableOrder.groupBy({
      by: ["restaurantId"],
      where: { status: "PAID" },
      _sum: { totalAmountDZD: true },
    }),
  ]);

  const gmvMap = new Map(
    gmvByRestaurant.map((g) => [g.restaurantId, g._sum.totalAmountDZD ?? 0])
  );

  const dtos: AdminRestaurantDTO[] = restaurants.map((r) => {
    const ownerUser = r.members[0]?.user;
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      status: r.status,
      rejectionReason: r.rejectionReason,
      wilayaName: r.commune.wilaya.nameFr,
      wilayaCode: r.commune.wilaya.code,
      communeName: r.commune.nameFr,
      address: r.address,
      phone: r.phone,
      email: r.email,
      ownerFullName: r.ownerFullName ?? ownerUser?.name ?? null,
      ownerPhone: r.ownerPhone ?? ownerUser?.phone ?? null,
      ownerEmail: ownerUser?.email ?? null,
      legalBusinessName: r.legalBusinessName,
      tradeRegisterNumber: r.tradeRegisterNumber,
      taxIdentificationNumber: r.taxIdentificationNumber,
      idCardDocumentUrl: r.idCardDocumentUrl,
      tradeRegisterDocumentUrl: r.tradeRegisterDocumentUrl,
      averageRating: r.averageRating,
      reviewsCount: r.reviewsCount,
      reservationsCount: r._count.reservations,
      tablesCount: r._count.tables,
      gmvDZD: gmvMap.get(r.id) ?? 0,
      createdAtIso: r.createdAt.toISOString(),
    };
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
          <Store className="h-7 w-7 text-[#D94E28]" />
          <span>Supervision & KYB Restaurants</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Inspectez chaque établissement, ses performances financières, ses pièces légales, et suspendez avec message personnalisé en 1 clic.
        </p>
      </div>

      <AdminRestaurantsClient restaurants={dtos} />
    </div>
  );
}
