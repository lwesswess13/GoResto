"use client";

import { useTransition } from "react";
import { assignReservationToTable } from "@/modules/pro/cockpit-actions";
import { Armchair, Loader2 } from "lucide-react";

interface TableOption {
  id: string;
  name: string;
  capacity: string;
}

interface TableAssignmentSelectorProps {
  reservationId: string;
  currentTableId: string | null;
  availableTables: TableOption[];
}

export function TableAssignmentSelector({
  reservationId,
  currentTableId,
  availableTables,
}: TableAssignmentSelectorProps) {
  const [isPending, startTransition] = useTransition();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tableId = e.target.value === "none" ? null : e.target.value;
    startTransition(async () => {
      const res = await assignReservationToTable(reservationId, tableId);
      if (!res.success) {
        alert(res.error || "Erreur d'assignation");
      }
    });
  };

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <div className="flex items-center gap-1 text-[var(--muted-foreground)]">
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D94E28]" />
        ) : (
          <Armchair className="h-3.5 w-3.5 text-[#D94E28]" />
        )}
        <span className="hidden sm:inline">Table :</span>
      </div>

      <select
        disabled={isPending}
        value={currentTableId || "none"}
        onChange={handleChange}
        className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--input-bg)] text-[var(--foreground)] text-xs font-semibold focus:outline-none focus:border-[#D94E28]"
      >
        <option value="none">Non assignée</option>
        {availableTables.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} ({t.capacity})
          </option>
        ))}
      </select>
    </div>
  );
}
