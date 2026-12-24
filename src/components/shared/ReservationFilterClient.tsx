"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Filter } from "lucide-react";

interface ReservationFilterClientProps {
  selectedDate: string;
  selectedStatus: string;
}

export function ReservationFilterClient({
  selectedDate,
  selectedStatus,
}: ReservationFilterClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleDateChange = (dateValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (dateValue) {
      params.set("date", dateValue);
    } else {
      params.delete("date");
    }
    router.push(`/pro/reservations?${params.toString()}`);
  };

  const handleStatusChange = (statusValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (statusValue && statusValue !== "ALL") {
      params.set("status", statusValue);
    } else {
      params.delete("status");
    }
    router.push(`/pro/reservations?${params.toString()}`);
  };

  return (
    <div className="bg-white border border-[#E5E7EB] p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Sélecteur de date */}
      <div className="flex items-center gap-2.5 w-full sm:w-auto">
        <Calendar className="h-4 w-4 text-[#D94E28] shrink-0" />
        <label className="text-xs font-semibold text-[#242424] shrink-0">
          Date du service :
        </label>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => handleDateChange(e.target.value)}
          className="text-xs px-3 py-1.5 border border-[#E5E7EB] rounded-lg bg-[#F9FAFB] text-[#242424] focus:outline-none focus:border-[#D94E28] w-full sm:w-auto"
        />
      </div>

      {/* Sélecteur de statut */}
      <div className="flex items-center gap-2.5 w-full sm:w-auto">
        <Filter className="h-4 w-4 text-[#777777] shrink-0" />
        <label className="text-xs font-semibold text-[#242424] shrink-0">
          Statut :
        </label>
        <select
          value={selectedStatus}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="text-xs px-3 py-1.5 border border-[#E5E7EB] rounded-lg bg-[#F9FAFB] text-[#242424] focus:outline-none focus:border-[#D94E28] w-full sm:w-auto"
        >
          <option value="ALL">Tous les statuts</option>
          <option value="CONFIRMED">Confirmés</option>
          <option value="SEATED">À table</option>
          <option value="COMPLETED">Terminés</option>
          <option value="NO_SHOW">No-show</option>
          <option value="CANCELLED">Annulés</option>
        </select>
      </div>
    </div>
  );
}
