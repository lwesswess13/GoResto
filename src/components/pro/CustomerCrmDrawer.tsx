"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  UserCheck,
  Tag,
  StickyNote,
  Loader2,
  Save,
  TrendingUp,
  Calendar,
  Wallet,
} from "lucide-react";
import {
  CustomerCrmSummary,
  getTableGuestCrmAction,
  updateCustomerCrmAction,
} from "@/modules/crm/actions";
import { CRM_QUICK_TAGS } from "@/modules/crm/constants";
import { ReliabilityScorePill } from "./ReliabilityScoreBadge";
import { formatDZD } from "@/lib/algeria-formatters";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface CustomerCrmDrawerProps {
  restaurantId: string;
  tableName: string;
  guestPhone: string;
  guestName: string;
  onClose: () => void;
}

export function CustomerCrmDrawer({
  restaurantId,
  tableName,
  guestPhone,
  guestName,
  onClose,
}: CustomerCrmDrawerProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [crm, setCrm] = useState<CustomerCrmSummary | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let active = true;
    const loadCrm = async () => {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setError(null);
      const res = await getTableGuestCrmAction({
        restaurantId,
        phone: guestPhone,
        guestName,
      });
      if (!active) return;
      if (res.success && res.data) {
        setCrm(res.data);
        setTags(res.data.tags);
        setNotes(res.data.notes ?? "");
      } else {
        setError(res.error ?? "Impossible de charger la fiche CRM.");
      }
      setLoading(false);
    };
    void loadCrm();
    return () => {
      active = false;
    };
  }, [restaurantId, guestPhone, guestName]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const toggleTag = (tag: string) => {
    setSavedNotice(false);
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSave = async () => {
    if (!crm) return;
    setSaving(true);
    setError(null);
    const res = await updateCustomerCrmAction({
      restaurantId,
      customerId: crm.customerId,
      tags,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (res.success) {
      setSavedNotice(true);
    } else {
      setError(res.error ?? "Erreur de sauvegarde.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-drawer-title"
    >
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-background text-foreground shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="crm-drawer-title" className="text-sm font-bold text-foreground">
                Fiche Mini-CRM · {guestName}
              </h2>
              <p className="text-xs text-muted-foreground">
                Table {tableName} · {guestPhone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche CRM"
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              <span className="text-sm">Chargement du profil client…</span>
            </div>
          ) : error && !crm ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          ) : crm ? (
            <>
              {/* Score Fiabilité Global */}
              <div className="flex items-center justify-between rounded-xl border border-border bg-card p-3.5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Fiabilité Réseau GoResto
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {crm.completedBookings} honorées · {crm.noShowCount} no-show ·{" "}
                    {crm.lateCancelCount} annul. tardive(s)
                  </p>
                </div>
                <ReliabilityScorePill score={crm.reliabilityScore} />
              </div>

              {/* KPIs POS */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Visites</span>
                  </div>
                  <p className="mt-1 text-lg font-extrabold text-foreground">
                    {crm.visitCount}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Wallet className="h-3.5 w-3.5 text-amber-400" />
                    <span>Panier moy.</span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-foreground">
                    {formatDZD(crm.averageSpendDZD)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5 text-sky-400" />
                    <span>Dernière visite</span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {crm.lastVisitAt
                      ? format(new Date(crm.lastVisitAt), "dd MMM yyyy", { locale: fr })
                      : "1ère visite"}
                  </p>
                </div>
              </div>

              {/* Tags rapides */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Tag className="h-3.5 w-3.5 text-amber-400" />
                  <span>Tags rapides</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CRM_QUICK_TAGS.map((tag) => {
                    const active = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        aria-pressed={active}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                            : "border-border bg-card text-muted-foreground hover:border-zinc-700 hover:text-zinc-200"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notes privées */}
              <div>
                <label
                  htmlFor="crm-private-notes"
                  className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  <StickyNote className="h-3.5 w-3.5 text-amber-400" />
                  <span>Notes privées de l&apos;équipe</span>
                </label>
                <textarea
                  id="crm-private-notes"
                  rows={4}
                  value={notes}
                  onChange={(e) => {
                    setSavedNotice(false);
                    setNotes(e.target.value);
                  }}
                  placeholder="Ex: Préfère la table calme près de la fenêtre, allergique aux arachides, aime le thé à la menthe sans sucre…"
                  className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {error && (
                <p className="text-xs text-red-400">{error}</p>
              )}
              {savedNotice && (
                <p className="text-xs font-semibold text-emerald-400">
                  Fiche CRM enregistrée avec succès.
                </p>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        {crm && (
          <div className="border-t border-border px-5 py-3.5 flex items-center justify-end gap-2.5 bg-background">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-zinc-900"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Enregistrer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
