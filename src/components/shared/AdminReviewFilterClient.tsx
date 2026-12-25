"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Filter } from "lucide-react";

interface AdminReviewFilterClientProps {
  currentStatus: string;
}

export function AdminReviewFilterClient({
  currentStatus,
}: AdminReviewFilterClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleFilterChange = (statusValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (statusValue && statusValue !== "ALL") {
      params.set("status", statusValue);
    } else {
      params.delete("status");
    }
    router.push(`/admin/reviews?${params.toString()}`);
  };

  return (
    <div className="bg-card border border-border p-4 rounded-2xl shadow-xs flex items-center justify-between">
      <div className="flex items-center gap-2.5 w-full sm:w-auto">
        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
        <label className="text-xs font-semibold text-foreground shrink-0">
          Statut de modération :
        </label>
        <select
          value={currentStatus}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="text-xs px-3 py-1.5 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:border-[#D94E28] w-full sm:w-auto"
        >
          <option value="ALL">Tous les statuts</option>
          <option value="PENDING_MODERATION">En attente de modération</option>
          <option value="PUBLISHED">Publiés</option>
          <option value="FLAGGED">Rejetés / Signalés</option>
          <option value="ARCHIVED">Archivés</option>
        </select>
      </div>
    </div>
  );
}
