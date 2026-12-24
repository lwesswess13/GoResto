"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  approveRestaurantAction,
  reviewPartnerApplication,
  suspendRestaurantAction,
} from "@/modules/admin/actions";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import {
  Search,
  Store,
  MapPin,
  Phone,
  Mail,
  FileText,
  ExternalLink,
  ShieldAlert,
  CheckCircle2,
  Ban,
  MessageSquare,
  Star,
  CalendarDays,
  Banknote,
  Loader2,
  X,
} from "lucide-react";

export interface AdminRestaurantDTO {
  id: string;
  name: string;
  slug: string;
  status: string;
  rejectionReason: string | null;
  wilayaName: string;
  wilayaCode: string;
  communeName: string;
  address: string;
  phone: string;
  email: string | null;
  ownerFullName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  legalBusinessName: string | null;
  tradeRegisterNumber: string | null;
  taxIdentificationNumber: string | null;
  idCardDocumentUrl: string | null;
  tradeRegisterDocumentUrl: string | null;
  averageRating: number;
  reviewsCount: number;
  reservationsCount: number;
  tablesCount: number;
  gmvDZD: number;
  createdAtIso: string;
}

const SUSPENSION_PRESETS = [
  "Activité temporairement suspendue : merci de mettre à jour votre Registre de Commerce (RC).",
  "Suspension suite à plusieurs signalements clients / no-shows non traités.",
  "Facturation / abonnement GoResto en attente de régularisation.",
  "Contrôle qualité en cours par l'équipe GoResto Algérie.",
];

export function AdminRestaurantsClient({
  restaurants,
}: {
  restaurants: AdminRestaurantDTO[];
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [suspendTarget, setSuspendTarget] = useState<AdminRestaurantDTO | null>(null);
  const [suspendMessage, setSuspendMessage] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.wilayaName.toLowerCase().includes(q) ||
        r.communeName.toLowerCase().includes(q) ||
        (r.ownerFullName ?? "").toLowerCase().includes(q) ||
        (r.ownerEmail ?? "").toLowerCase().includes(q) ||
        (r.tradeRegisterNumber ?? "").toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
      );
    });
  }, [restaurants, query, statusFilter]);

  const counts = useMemo(
    () => ({
      ALL: restaurants.length,
      ACTIVE: restaurants.filter((r) => r.status === "ACTIVE").length,
      PENDING_REVIEW: restaurants.filter((r) => r.status === "PENDING_REVIEW").length,
      SUSPENDED: restaurants.filter((r) => r.status === "SUSPENDED").length,
      DRAFT: restaurants.filter((r) => r.status === "DRAFT").length,
    }),
    [restaurants]
  );

  const handleApproveOrReactivate = (resto: AdminRestaurantDTO) => {
    setFeedback(null);
    startTransition(async () => {
      const res =
        resto.status === "PENDING_REVIEW"
          ? await reviewPartnerApplication(resto.id, "APPROVE")
          : await approveRestaurantAction(resto.id);
      setFeedback({
        type: res.success ? "ok" : "err",
        text: res.message || res.error || "Opération terminée.",
      });
    });
  };

  const handleConfirmSuspend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await suspendRestaurantAction(suspendTarget.id, suspendMessage);
      if (res.success) {
        setSuspendTarget(null);
        setSuspendMessage("");
      }
      setFeedback({
        type: res.success ? "ok" : "err",
        text: res.message || res.error || "Suspension appliquée.",
      });
    });
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Barre de recherche & filtres statuts */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, wilaya, gérant, email, téléphone ou n° RC..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-background border border-border text-xs text-foreground placeholder:text-zinc-500 focus:outline-none focus:border-[#D94E28]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "ALL", label: `Tous (${counts.ALL})` },
              { key: "ACTIVE", label: `Actifs (${counts.ACTIVE})` },
              { key: "PENDING_REVIEW", label: `En attente KYB (${counts.PENDING_REVIEW})` },
              { key: "SUSPENDED", label: `Suspendus (${counts.SUSPENDED})` },
              { key: "DRAFT", label: `Brouillons (${counts.DRAFT})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === tab.key
                  ? "bg-[#D94E28] text-foreground"
                  : "bg-background text-muted-foreground border border-border hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Liste des établissements */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-card border border-border rounded-2xl text-xs text-muted-foreground">
          Aucun restaurant ne correspond à ces critères.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((resto) => {
            const isActive = resto.status === "ACTIVE";
            const isPendingStatus = resto.status === "PENDING_REVIEW";
            const isSuspended = resto.status === "SUSPENDED";

            return (
              <div
                key={resto.id}
                className={`bg-card border rounded-2xl p-5 space-y-4 ${
                  isSuspended
                    ? "border-rose-500/40"
                    : isPendingStatus
                    ? "border-amber-500/40"
                    : "border-border"
                }`}
              >
                {/* En-tête + Actions Admin */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Store className="h-4 w-4 text-[#D94E28]" />
                      <h2 className="text-base font-extrabold text-foreground">{resto.name}</h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                          isActive
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                            : isPendingStatus
                            ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                            : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                        }`}
                      >
                        {resto.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                        {resto.communeName} ({resto.wilayaCode} - {resto.wilayaName})
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="h-3.5 w-3.5 text-zinc-500" />
                        {resto.phone}
                      </span>
                      {resto.ownerEmail && (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-zinc-500" />
                          {resto.ownerEmail}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Boutons d'action */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/restaurant/${resto.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted hover:bg-zinc-200 dark:hover:bg-zinc-700 text-foreground text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Fiche
                    </Link>

                    <a
                      href={buildWhatsAppUrl(
                        resto.ownerPhone || resto.phone,
                        `Salam ${resto.ownerFullName || resto.name}, message de l'administration GoResto Algérie : `
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>

                    {!isActive && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleApproveOrReactivate(resto)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        {isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {isPendingStatus ? "Approuver KYB" : "Réactiver"}
                      </button>
                    )}

                    {!isSuspended && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setSuspendTarget(resto);
                          setSuspendMessage(resto.rejectionReason || "");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Suspendre + Message
                      </button>
                    )}
                  </div>
                </div>

                {/* Bandeau si suspendu avec son message actif */}
                {isSuspended && resto.rejectionReason && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2.5">
                    <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-rose-300">
                        Message affiché au restaurateur :
                      </span>{" "}
                      {resto.rejectionReason}
                    </div>
                  </div>
                )}

                {/* Métriques & KYB */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-background border border-border">
                    <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                      <Banknote className="h-3.5 w-3.5 text-emerald-400" />
                      CA POS Encaissé
                    </div>
                    <p className="font-mono font-black text-sm text-foreground mt-1">
                      {resto.gmvDZD.toLocaleString("fr-DZ")} DA
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-background border border-border">
                    <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                      <CalendarDays className="h-3.5 w-3.5 text-blue-400" />
                      Réservations / Tables
                    </div>
                    <p className="font-mono font-black text-sm text-foreground mt-1">
                      {resto.reservationsCount} résas • {resto.tablesCount} tables
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-background border border-border">
                    <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                      <Star className="h-3.5 w-3.5 text-amber-400" />
                      Réputation
                    </div>
                    <p className="font-mono font-black text-sm text-foreground mt-1">
                      {resto.averageRating > 0 ? `${resto.averageRating.toFixed(1)}★` : "—"} (
                      {resto.reviewsCount} avis)
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-background border border-border">
                    <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                      <FileText className="h-3.5 w-3.5 text-purple-400" />
                      Dossier Légal (RC / NIF)
                    </div>
                    <p className="font-mono font-bold text-xs text-foreground mt-1 truncate">
                      {resto.tradeRegisterNumber || "Non renseigné"}
                      {resto.taxIdentificationNumber ? ` / ${resto.taxIdentificationNumber}` : ""}
                    </p>
                    {(resto.idCardDocumentUrl || resto.tradeRegisterDocumentUrl) && (
                      <div className="flex gap-2 mt-1.5 text-[11px]">
                        {resto.idCardDocumentUrl && (
                          <a
                            href={resto.idCardDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline"
                          >
                            Voir CNI
                          </a>
                        )}
                        {resto.tradeRegisterDocumentUrl && (
                          <a
                            href={resto.tradeRegisterDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline"
                          >
                            Voir RC
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de suspension avec message personnalisé */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                  <Ban className="h-5 w-5 text-rose-500" />
                  Suspendre : {suspendTarget.name}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Ce message bloquera son espace Pro (/pro) et lui sera affiché immédiatement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1.5 rounded-xl bg-muted text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSuspend} className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Modèles rapides
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUSPENSION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSuspendMessage(preset)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-background border border-border hover:border-rose-500/50 text-muted-foreground"
                    >
                      {preset.slice(0, 52)}...
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Message personnalisé affiché au restaurant *
                </label>
                <textarea
                  required
                  rows={4}
                  value={suspendMessage}
                  onChange={(e) => setSuspendMessage(e.target.value)}
                  placeholder="Écrivez le message exact que le gérant verra en ouvrant son espace Pro..."
                  className="w-full p-3 rounded-xl bg-background border border-border text-xs text-foreground focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-muted"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isPending || !suspendMessage.trim()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirmer la suspension
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
