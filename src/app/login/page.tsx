import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/shared/LoginForm";
import Link from "next/link";
import { GoRestoLogo } from "@/components/brand/GoRestoLogo";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connectez-vous à votre espace client ou professionnel GoResto Algérie.",
};

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const resolvedParams = await searchParams;

  if (session?.user?.id) {
    // 1. Vérifier si l'utilisateur est rattaché à un restaurant comme gérant ou employé
    const membership = await prisma.restaurantMember.findFirst({
      where: { userId: session.user.id },
    });

    const role = session.user.role;

    if (
      membership ||
      role === "RESTAURATEUR_OWNER" ||
      role === "RESTAURATEUR_STAFF"
    ) {
      redirect("/pro");
    }

    if (role === "ADMIN" || role === "SUPER_ADMIN") {
      redirect("/admin");
    }

    redirect(resolvedParams.callbackUrl || "/account");
  }

  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-3xl p-8 shadow-xs space-y-6 text-[var(--foreground)]">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex justify-center mb-2">
            <GoRestoLogo size="lg" />
          </Link>
          <h1 className="text-xl font-extrabold text-[var(--foreground)]">Connexion</h1>
          <p className="text-xs text-[var(--muted-foreground)]">
            Accédez à votre espace GoResto.
          </p>
        </div>

        <LoginForm callbackUrl={resolvedParams.callbackUrl} />

        <p className="text-center text-xs text-[var(--muted-foreground)] pt-2 border-t border-[var(--border)]">
          Pas encore de compte ?{" "}
          <Link href="/register" className="font-semibold text-[#D94E28] hover:underline">
            Créer un compte
          </Link>
        </p>
      </div>
    </div>
  );
}
