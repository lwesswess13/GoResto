import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { User, Mail, Phone, ShieldCheck, ChevronLeft } from "lucide-react";

export default async function AccountProfilePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/profile");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link
          href="/account"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#D94E28] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Retour à mon espace</span>
        </Link>

        <div className="border-b border-[var(--border)] pb-4">
          <h1 className="text-2xl font-extrabold tracking-tight">Mon Profil</h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">Vos coordonnées associées à vos réservations.</p>
        </div>

        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center gap-3 pb-4 border-b border-[var(--border)]">
            <div className="p-3 bg-red-500/10 text-[#D94E28] rounded-xl">
              <User className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-base">{user.name ?? "Utilisateur"}</p>
              <span className="text-[11px] text-emerald-500 font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" /> Compte actif
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[var(--muted-foreground)] block mb-1">Adresse e-mail</label>
              <div className="p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] font-mono">
                {user.email}
              </div>
            </div>

            <div>
              <label className="text-[var(--muted-foreground)] block mb-1">Numéro de téléphone</label>
              <div className="p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] font-mono">
                {user.phone ?? "Non renseigné"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
