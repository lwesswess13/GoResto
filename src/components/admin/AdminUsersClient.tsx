"use client";

import { useMemo, useState, useTransition } from "react";
import { AccountStatus, UserRole } from "@prisma/client";
import {
  updateUserAccountStatusAction,
  updateUserRoleAction,
} from "@/modules/admin/actions";
import { Search, ShieldAlert, CheckCircle2, Ban, X } from "lucide-react";

export interface AdminUserDTO {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  restaurantNames: string[];
  reservationsCount: number;
  createdAtIso: string;
}

export function AdminUsersClient({
  users,
  currentAdminId,
}: {
  users: AdminUserDTO[];
  currentAdminId: string;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q) ||
        u.restaurantNames.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [users, query, roleFilter]);

  return (
    <div className="space-y-5">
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

      <div className="bg-card border border-border rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, email, téléphone ou restaurant..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-background border border-border text-xs text-foreground focus:outline-none focus:border-[#D94E28]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground"
        >
          <option value="ALL">Tous les rôles ({users.length})</option>
          <option value="CUSTOMER">Clients</option>
          <option value="RESTAURATEUR_OWNER">Gérants (Owners)</option>
          <option value="RESTAURATEUR_STAFF">Staff Restaurant</option>
          <option value="ADMIN">Admins</option>
          <option value="SUPER_ADMIN">Super Admins</option>
        </select>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="divide-y divide-border">
          {filtered.map((u) => {
            const isSelf = u.id === currentAdminId;
            const isSuspended = u.status === "SUSPENDED";

            return (
              <div
                key={u.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-950/60 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-foreground">
                      {u.name || "Sans nom"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isSuspended
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-emerald-500/15 text-emerald-400"
                      }`}
                    >
                      {u.status}
                    </span>
                    {isSelf && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300">
                        Vous
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground font-mono">
                    {u.email || "—"} • {u.phone || "—"} • {u.reservationsCount} résa(s)
                  </p>

                  {u.restaurantNames.length > 0 && (
                    <p className="text-[11px] text-amber-400 font-semibold">
                      Établissement(s) : {u.restaurantNames.join(", ")}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    disabled={isPending || isSelf}
                    value={u.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      startTransition(async () => {
                        const res = await updateUserRoleAction(u.id, nextRole);
                        setFeedback({
                          type: res.success ? "ok" : "err",
                          text: res.message || res.error || "Rôle mis à jour.",
                        });
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-background border border-border text-xs font-semibold text-foreground disabled:opacity-50"
                  >
                    <option value="CUSTOMER">CUSTOMER</option>
                    <option value="RESTAURATEUR_OWNER">RESTAURATEUR_OWNER</option>
                    <option value="RESTAURATEUR_STAFF">RESTAURATEUR_STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  </select>

                  {!isSelf && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        const nextStatus: AccountStatus = isSuspended
                          ? "ACTIVE"
                          : "SUSPENDED";
                        startTransition(async () => {
                          const res = await updateUserAccountStatusAction(
                            u.id,
                            nextStatus
                          );
                          setFeedback({
                            type: res.success ? "ok" : "err",
                            text: res.message || res.error || "Statut mis à jour.",
                          });
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                        isSuspended
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30"
                      }`}
                    >
                      {isSuspended ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Réactiver
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          Suspendre
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
        <ShieldAlert className="h-3.5 w-3.5" />
        Par sécurité, vous ne pouvez ni suspendre ni rétrograder votre propre compte administrateur.
      </p>
    </div>
  );
}
