import Link from "next/link";
import { Suspense } from "react";
import { HeaderAuth, HeaderAuthSkeleton } from "./HeaderAuth";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";
import { MobileNavMenu } from "./MobileNavMenu";

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-[var(--border)] bg-[#FAF8F5]/85 dark:bg-[#121211]/85 backdrop-blur-md">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-85 shrink-0">
            <span className="hidden sm:inline-flex">
              <GoRestoLogo size="md" />
            </span>
            <span className="inline-flex sm:hidden">
              <GoRestoLogo size="sm" />
            </span>
            <span className="hidden sm:inline-block rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted-foreground)]">
              Alger
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-[var(--muted-foreground)]">
            <Link href="/restaurants" className="hover:text-[var(--foreground)] transition-colors">
              Restaurants
            </Link>
            <Link href="/pro" prefetch={false} className="hover:text-[var(--foreground)] transition-colors">
              Espace Restaurateur
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Suspense fallback={<HeaderAuthSkeleton />}>
            <HeaderAuth />
          </Suspense>
          <MobileNavMenu />
        </div>
      </div>
    </header>
  );
}
