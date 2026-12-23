"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { TableExitModal } from "./TableExitModal";

interface TableExitButtonProps {
  reservationId: string;
  guestName: string;
  requireBillAmount: boolean;
}

export function TableExitButton({
  reservationId,
  guestName,
  requireBillAmount,
}: TableExitButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="px-3 py-1.5 bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
      >
        <LogOut className="h-3.5 w-3.5" />
        Libérer la table
      </button>

      <TableExitModal
        reservationId={reservationId}
        guestName={guestName}
        requireBillAmount={requireBillAmount}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSuccess={() => window.location.reload()}
      />
    </>
  );
}
