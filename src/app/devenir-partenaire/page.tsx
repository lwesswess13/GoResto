import type { Metadata } from "next";
import prisma from "@/lib/prisma";
import { PartnerApplicationForm } from "@/components/shared/PartnerApplicationForm";
import { ALGIERS_WILAYA_CODE } from "@/lib/algiers";
import { createKybUploadToken } from "@/lib/security-guards";
import { ShieldCheck, FileText, CheckCircle2, Store, AlertTriangle } from "lucide-react";

export const metadata: Metadata = {
  title: "Devenir partenaire restaurateur à Alger",
  description:
    "Inscrivez votre restaurant sur GoResto Alger : gestion des réservations en direct, plan de salle, POS et visibilité locale.",
};

export const dynamic = "force-dynamic";

export default async function PartnerRegisterPage() {
  // Récupération des communes d'Alger (16) avec fallback propre si la BDD est indisponible
  let communes: Awaited<
    ReturnType<
      typeof prisma.commune.findMany<{
        include: { wilaya: true };
      }>
    >
  > = [];
  let dbUnavailable = false;

  try {
    communes = await prisma.commune.findMany({
      where: { wilayaCode: ALGIERS_WILAYA_CODE },
      include: { wilaya: true },
      orderBy: [{ nameFr: "asc" }],
    });
  } catch {
    console.warn("[GoResto] Base de données inaccessible sur /devenir-partenaire.");
    dbUnavailable = true;
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-12 px-4 sm:px-6 lg:px-8 text-[var(--foreground)]">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex p-3 bg-[#D94E28] text-white rounded-2xl shadow-sm mb-2">
            <Store className="h-8 w-8" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Inscrire votre restaurant à Alger
          </h1>
          <p className="text-sm text-[var(--muted-foreground)] max-w-xl mx-auto">
            Service actuellement ouvert uniquement aux établissements situés à Alger (16).
          </p>
        </div>

        {/* Garanties & Sécurité */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" /> Établissements Certifiés
            </div>
            <p className="text-[var(--muted-foreground)]">Seuls les restaurants officiellement enregistrés au RC sont publiés.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
              <FileText className="h-4 w-4" /> Confidentialité Totale
            </div>
            <p className="text-[var(--muted-foreground)]">Vos documents juridiques restent strictement confidentiels et protégés.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
              <CheckCircle2 className="h-4 w-4" /> Cockpit Métier Inclus
            </div>
            <p className="text-[var(--muted-foreground)]">Accès complet au plan de salle, réservations en direct et suivi financier.</p>
          </div>
        </div>

        {dbUnavailable && (
          <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Base de données temporairement inaccessible</p>
              <p className="mt-0.5 opacity-90">
                La liste des wilayas et communes n&apos;a pas pu être chargée. Vérifiez que votre projet Supabase est actif (non mis en pause) et que <code>DATABASE_URL</code> est à jour.
              </p>
            </div>
          </div>
        )}

        {/* Formulaire complet */}
        <PartnerApplicationForm
          kybUploadToken={createKybUploadToken()}
          communes={communes.map((c) => ({
            id: c.id,
            nameFr: c.nameFr,
            wilayaName: c.wilaya.nameFr,
            wilayaCode: c.wilaya.code,
          }))}
        />
      </div>
    </div>
  );
}
