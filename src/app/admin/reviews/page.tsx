import { Suspense } from "react";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Prisma, ReviewStatus } from "@prisma/client";
import { AdminReviewStatusButton } from "@/components/shared/AdminReviewStatusButton";
import { AdminReviewFilterClient } from "@/components/shared/AdminReviewFilterClient";
import {
  MessageSquare,
  Star,
  Store,
  User,
  Calendar,
  AlertCircle,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AdminReviewsContentProps {
  searchParams: Promise<{
    status?: string;
  }>;
}

async function AdminReviewsContent({ searchParams }: AdminReviewsContentProps) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin/reviews");
  }

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const resolvedParams = await searchParams;
  const statusFilter = resolvedParams.status || "ALL";

  const whereClause: Prisma.ReviewWhereInput = {};
  if (
    statusFilter !== "ALL" &&
    Object.values(ReviewStatus).includes(statusFilter as ReviewStatus)
  ) {
    whereClause.status = statusFilter as ReviewStatus;
  }

  const reviews = await prisma.review.findMany({
    where: whereClause,
    orderBy: { createdAt: "desc" },
    include: {
      restaurant: true,
      user: true,
      reservation: true,
    },
  });

  return (
    <div className="space-y-6">
      <AdminReviewFilterClient currentStatus={statusFilter} />

      <div className="bg-card border border-border rounded-2xl shadow-xs overflow-hidden">
        {reviews.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground space-y-2">
            <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto opacity-40" />
            <p className="text-sm font-medium">Aucun avis pour ce critère de recherche.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {reviews.map((rev) => {
              const reviewDate = format(new Date(rev.createdAt), "dd MMMM yyyy", {
                locale: fr,
              });

              return (
                <div
                  key={rev.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-5 hover:bg-[#F9FAFB] transition-colors"
                >
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#242424]">
                        <User className="h-3.5 w-3.5 text-[#777777]" />
                        <span>{rev.user.name ?? rev.user.email}</span>
                      </div>

                      <span className="text-gray-300">•</span>

                      <div className="flex items-center gap-1.5 text-xs text-[#777777]">
                        <Store className="h-3.5 w-3.5 text-[#D94E28]" />
                        <Link
                          href={`/restaurant/${rev.restaurant.slug}`}
                          target="_blank"
                          className="font-medium hover:underline inline-flex items-center gap-1"
                        >
                          <span>{rev.restaurant.name}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>

                      <span className="text-gray-300">•</span>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          rev.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : rev.status === "PENDING_MODERATION"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <div className="flex items-center gap-1 text-amber-500">
                        <Star className="h-4 w-4 fill-amber-400 stroke-amber-500" />
                        <span className="text-[#242424]">Note globale : {rev.rating}/5</span>
                      </div>
                      {rev.foodRating && (
                        <span className="text-[#777777]">Cuisine : {rev.foodRating}/5</span>
                      )}
                      {rev.serviceRating && (
                        <span className="text-[#777777]">Service : {rev.serviceRating}/5</span>
                      )}
                    </div>

                    <p className="text-xs text-[#242424] leading-relaxed bg-[#F9FAFB] p-3 rounded-xl border border-[#E5E7EB]">
                      {rev.comment}
                    </p>

                    <div className="flex items-center gap-4 text-[11px] text-[#777777]">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Déposé le {reviewDate}
                      </span>
                      <span>
                        Réf. Réservation :{" "}
                        <strong className="font-mono text-[#242424]">
                          {rev.reservation.referenceNumber}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 self-start">
                    <AdminReviewStatusButton
                      reviewId={rev.id}
                      currentStatus={rev.status}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#242424] tracking-tight flex items-center gap-2.5">
            <MessageSquare className="h-7 w-7 text-[#D94E28]" />
            <span>Modération des Avis Clients</span>
          </h1>
          <p className="text-xs text-[#777777] mt-1">
            Garantie d&apos;authenticité : seuls les repas réellement consommés peuvent être évalués.
          </p>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="p-12 text-center text-[#777777] flex items-center justify-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-[#D94E28]" />
            <span className="text-sm">Chargement des avis...</span>
          </div>
        }
      >
        <AdminReviewsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
