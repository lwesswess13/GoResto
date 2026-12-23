"use client";

import React, { useState } from "react";
import { Menu, X } from "lucide-react";

interface ProSidebarWrapperProps {
  restaurantName: string;
  children: React.ReactNode;
}

export function ProSidebarWrapper({
  restaurantName,
  children,
}: ProSidebarWrapperProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Barre mobile compacte */}
      <div className="md:hidden flex items-center justify-between border-b border-[var(--border)] bg-[var(--card)] px-4 py-3">
        <span className="text-sm font-extrabold truncate">{restaurantName}</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Fermer la navigation" : "Ouvrir la navigation"}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] px-3 py-1.5 text-xs font-bold"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span>Menu Pro</span>
        </button>
      </div>

      {/* Sidebar repliée sur mobile, fixe sur desktop */}
      <aside
        className={`${
          open ? "flex" : "hidden"
        } md:flex w-full md:w-64 bg-[var(--card)] border-b md:border-b-0 md:border-r border-[var(--border)] p-4 flex-col justify-between shrink-0`}
      >
        {children}
      </aside>
    </>
  );
}
