"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Search } from "lucide-react";

interface AdminRestaurantFilterClientProps {
  currentStatus: string;
  currentSearch: string;
}

export function AdminRestaurantFilterClient({
  currentStatus,
  currentSearch,
}: AdminRestaurantFilterClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "ALL") {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/admin/restaurants?${params.toString()}`);
  };

  return (
    <div className="bg-card border border-border p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Recherche textuelle */}
      <div className="flex items-center gap-2.5 w-full sm:w-80">
        <Search className="h-4 w-4 text-muted-foreground shrink-0" />
        <input
          type="text"
          defaultValue={currentSearch}
          placeholder="Rechercher par nom ou téléphone..."
          onChange={(e) => handleFilterChange("q", e.target.value)}
          className="text-xs px-3 py-1.5 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:border-[#D94E28] w-full"
        />
      </div>

      {/* Filtre par statut */}
      <div className="flex items-center gap-2.5 w-full sm:w-auto">
        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
        <label className="text-xs font-semibold text-foreground shrink-0">
          Statut :
        </label>
        <select
          value={currentStatus}
          onChange={(e) => handleFilterChange("status", e.target.value)}
          className="text-xs px-3 py-1.5 border border-[#E5E7EB] rounded-lg bg-[#F9FAFB] text-[#242424] focus:outline-none focus:border-[#D94E28] w-full sm:w-auto"
        >
          <option value="ALL">Tous les établissements</option>
          <option value="PENDING_REVIEW">En attente de validation</option>
          <option value="ACTIVE">Actifs / En ligne</option>
          <option value="SUSPENDED">Suspendus</option>
          <option value="DRAFT">Brouillons</option>
        </select>
      </div>
    </div>
  );
}
