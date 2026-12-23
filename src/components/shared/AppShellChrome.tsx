"use client";

import { usePathname } from "next/navigation";
import React from "react";

interface AppShellChromeProps {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}

export function AppShellChrome({ header, footer, children }: AppShellChromeProps) {
  const pathname = usePathname() || "";
  const isWorkspaceShell =
    pathname.startsWith("/pro") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/embed") ||
    pathname.startsWith("/t/");

  if (isWorkspaceShell) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      {header}
      <main className="flex-1">{children}</main>
      {footer}
    </div>
  );
}
