"use client";

import { useState, useTransition } from "react";
import { addStaffMember, updatePermissions, removeStaffMember } from "@/modules/pro/team-actions";
import { UserPlus, Trash2, ShieldCheck, Loader2 } from "lucide-react";

interface MemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  canViewFinances: boolean;
  canManageMenu: boolean;
  canManagePhotos: boolean;
  canManageTables: boolean;
}

interface TeamManagerClientProps {
  restaurantId: string;
  currentUserId: string;
  members: MemberItem[];
}

export function TeamManagerClient({ restaurantId, currentUserId, members }: TeamManagerClientProps) {
  const [email, setEmail] = useState("");
  const [canViewFinances, setCanViewFinances] = useState(false);
  const [canManageMenu, setCanManageMenu] = useState(false);
  const [canManagePhotos, setCanManagePhotos] = useState(false);
  const [canManageTables, setCanManageTables] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addStaffMember(restaurantId, email, {
        canViewFinances,
        canManageMenu,
        canManagePhotos,
        canManageTables,
      });

      if (res.success) {
        setEmail("");
        setCanViewFinances(false);
        setCanManageMenu(false);
        setCanManagePhotos(false);
        setCanManageTables(false);
        alert(res.message);
      } else {
        alert(res.error);
      }
    });
  };

  const handleToggle = (member: MemberItem, field: "canViewFinances" | "canManageMenu" | "canManagePhotos" | "canManageTables") => {
    const updated = {
      canViewFinances: member.canViewFinances,
      canManageMenu: member.canManageMenu,
      canManagePhotos: member.canManagePhotos,
      canManageTables: member.canManageTables,
      [field]: !member[field],
    };

    startTransition(async () => {
      await updatePermissions(member.id, restaurantId, updated);
    });
  };

  const handleRemove = (memberId: string) => {
    if (!confirm("Voulez-vous retirer cet employé de l'équipe ?")) return;
    startTransition(async () => {
      await removeStaffMember(memberId, restaurantId);
    });
  };

  return (
    <div className="space-y-8">
      {/* Formulaire d'ajout */}
      <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl shadow-xs space-y-4">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[#D94E28]" />
          Ajouter un membre à l&apos;équipe
        </h3>

        <form onSubmit={handleAddEmployee} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Adresse e-mail du compte employé GoResto
            </label>
            <input
              type="email"
              required
              placeholder="ex: serveur@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full max-w-md px-3 py-2 text-xs border border-[var(--border)] rounded-xl bg-[var(--input-bg)]"
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold block text-[var(--muted-foreground)] uppercase tracking-wider">
              Permissions accordées :
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <label className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-xl cursor-pointer text-xs font-medium bg-[var(--input-bg)]">
                <input
                  type="checkbox"
                  checked={canViewFinances}
                  onChange={(e) => setCanViewFinances(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Cockpit Finances</span>
              </label>

              <label className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-xl cursor-pointer text-xs font-medium bg-[var(--input-bg)]">
                <input
                  type="checkbox"
                  checked={canManageMenu}
                  onChange={(e) => setCanManageMenu(e.target.checked)}
                  className="rounded text-[#D94E28] focus:ring-[#D94E28]"
                />
                <span>Gestion de la Carte</span>
              </label>

              <label className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-xl cursor-pointer text-xs font-medium bg-[var(--input-bg)]">
                <input
                  type="checkbox"
                  checked={canManagePhotos}
                  onChange={(e) => setCanManagePhotos(e.target.checked)}
                  className="rounded text-[#D94E28] focus:ring-[#D94E28]"
                />
                <span>Gestion des Photos</span>
              </label>

              <label className="flex items-center gap-2 p-3 border border-[var(--border)] rounded-xl cursor-pointer text-xs font-medium bg-[var(--input-bg)]">
                <input
                  type="checkbox"
                  checked={canManageTables}
                  onChange={(e) => setCanManageTables(e.target.checked)}
                  className="rounded text-[#D94E28] focus:ring-[#D94E28]"
                />
                <span>Plan de Tables</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="px-5 py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Enregistrer l&apos;employé
          </button>
        </form>
      </div>

      {/* Liste des membres et commutateurs de permissions */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-[var(--border)]">
          <h3 className="font-bold text-sm">Équipe de l&apos;établissement ({members.length})</h3>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {members.map((m) => (
            <div key={m.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{m.name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--input-bg)] text-[var(--muted-foreground)] border border-[var(--border)]">
                    {m.role}
                  </span>
                </div>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{m.email}</p>
              </div>

              {m.role !== "OWNER" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleToggle(m, "canViewFinances")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      m.canViewFinances
                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                        : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border-[var(--border)]"
                    }`}
                  >
                    Finances : {m.canViewFinances ? "Autorisé" : "Refusé"}
                  </button>

                  <button
                    onClick={() => handleToggle(m, "canManageMenu")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      m.canManageMenu
                        ? "bg-blue-500/10 text-blue-500 border-blue-500/30"
                        : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border-[var(--border)]"
                    }`}
                  >
                    Menu : {m.canManageMenu ? "Autorisé" : "Refusé"}
                  </button>

                  <button
                    onClick={() => handleToggle(m, "canManagePhotos")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      m.canManagePhotos
                        ? "bg-purple-500/10 text-purple-500 border-purple-500/30"
                        : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border-[var(--border)]"
                    }`}
                  >
                    Photos : {m.canManagePhotos ? "Autorisé" : "Refusé"}
                  </button>

                  <button
                    onClick={() => handleToggle(m, "canManageTables")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      m.canManageTables
                        ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                        : "bg-[var(--input-bg)] text-[var(--muted-foreground)] border-[var(--border)]"
                    }`}
                  >
                    Tables : {m.canManageTables ? "Autorisé" : "Refusé"}
                  </button>

                  <button
                    onClick={() => handleRemove(m.id)}
                    className="p-1.5 text-[var(--muted-foreground)] hover:text-rose-500 hover:bg-rose-500/10 rounded-lg ml-2 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
