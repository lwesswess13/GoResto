import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Flag } from "lucide-react";
import {
  AdminReportsClient,
  AdminReportDTO,
} from "@/components/admin/AdminReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin/reports");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const reports = await prisma.report.findMany({
    include: {
      restaurant: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const dtos: AdminReportDTO[] = reports.map((r) => ({
    id: r.id,
    reporterType: r.reporterType,
    category: r.category,
    status: r.status,
    reporterName: r.reporterName,
    reporterPhone: r.reporterPhone,
    reporterEmail: r.reporterEmail,
    restaurantId: r.restaurantId,
    restaurantName: r.restaurant?.name ?? null,
    restaurantSlug: r.restaurant?.slug ?? null,
    subject: r.subject,
    description: r.description,
    adminNote: r.adminNote,
    createdAtIso: r.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
          <Flag className="h-7 w-7 text-[#D94E28]" />
          <span>Signalements & Tickets Support</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Recevez et traitez en direct tous les signalements des clients et des restaurateurs.
        </p>
      </div>

      <AdminReportsClient reports={dtos} />
    </div>
  );
}
