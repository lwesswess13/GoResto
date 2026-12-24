"use client";

import { useState, useTransition } from "react";
import { createTableAction, deleteTableAction } from "@/modules/pro/management-actions";
import { Armchair, Plus, Trash2, Users, Loader2, AlertCircle } from "lucide-react";

interface TableItem {
  id: string;
  name: string;
  minCovers: number;
  maxCovers: number;
  areaId: string | null;
  isActive: boolean;
}

interface AreaItem {
  id: string;
  name: string;
}

interface TableManagerClientProps {
  restaurantId: string;
  canManage: boolean;
  initialTables: TableItem[];
  areas: AreaItem[];
}

export function TableManagerClient({
  restaurantId,
  canManage,
  initialTables,
  areas,
}: TableManagerClientProps) {
  const [tables, setTables] = useState<TableItem[]>(initialTables);
  const [name, setName] = useState("");
  const [minCovers, setMinCovers] = useState(2);
  const [maxCovers, setMaxCovers] = useState(4);
  const [areaId, setAreaId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setError(null);

    if (minCovers > maxCovers) {
      setError("Le nombre minimum de personnes ne peut pas être supérieur au maximum.");
      return;
    }

    startTransition(async () => {
      const res = await createTableAction(
        restaurantId,
        name.trim(),
        minCovers,
        maxCovers,
        areaId || undefined
      );

      if (res.success) {
        setTables((prev) => [
          ...prev,
          {
            id: Math.random().toString(),
            name: name.trim(),
            minCovers,
            maxCovers,
            areaId: areaId || null,
            isActive: true,
          },
        ]);
        setName("");
        setMinCovers(2);
        setMaxCovers(4);
        setAreaId("");
      } else {
        setError(res.error || "Erreur lors de la création de la table.");
      }
    });
  };

  const handleDeleteTable = (tableId: string) => {
    if (!canManage) return;
    if (!confirm("Voulez-vous supprimer cette table ?")) return;

    startTransition(async () => {
      const res = await deleteTableAction(tableId, restaurantId);
      if (res.success) {
        setTables((prev) => prev.filter((t) => t.id !== tableId));
      } else {
        alert(res.error || "Erreur lors de la suppression de la table.");
      }
    });
  };

  return (
    <div className="space-y-8 text-[var(--foreground)]">
      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Formulaire d'ajout d'une table */}
      {canManage && (
        <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl shadow-xs space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#D94E28]" />
            Ajouter une nouvelle table
          </h2>

          <form onSubmit={handleCreateTable} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-semibold mb-1">Nom / Numéro de table</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Table 12, T-01, Saloon..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Capacité Min (pers.)</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={minCovers}
                  onChange={(e) => setMinCovers(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Capacité Max (pers.)</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  required
                  value={maxCovers}
                  onChange={(e) => setMaxCovers(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] font-mono text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Zone / Salle (facultatif)</label>
                <select
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-[var(--foreground)] focus:outline-none focus:border-[#D94E28]"
                >
                  <option value="">Salle principale</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending || !name.trim()}
              className="px-5 py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-white font-bold rounded-xl transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>Créer la table</span>
            </button>
          </form>
        </div>
      )}

      {/* Grille des tables configurées */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <Armchair className="h-5 w-5 text-[#D94E28]" />
            <h2 className="text-sm font-bold">Tables configurées ({tables.length})</h2>
          </div>
          <span className="text-xs text-[var(--muted-foreground)]">
            Total capacité max : {tables.reduce((acc, t) => acc + t.maxCovers, 0)} couverts
          </span>
        </div>

        {tables.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)] py-6 text-center">
            Aucune table enregistrée pour le moment.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {tables.map((table) => {
              const area = areas.find((a) => a.id === table.areaId);

              return (
                <div
                  key={table.id}
                  className="p-4 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] flex flex-col justify-between min-h-[120px] transition-all hover:border-[#D94E28]/50"
                >
                  <div className="flex items-start justify-between">
                    <span className="font-bold text-sm tracking-tight">{table.name}</span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTable(table.id)}
                        disabled={isPending}
                        title="Supprimer la table"
                        className="text-[var(--muted-foreground)] hover:text-rose-500 p-1 rounded-md transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 my-2">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                      <Users className="h-3.5 w-3.5 text-[#D94E28]" />
                      <span className="font-mono font-semibold text-[var(--foreground)]">
                        {table.minCovers === table.maxCovers
                          ? `${table.minCovers} couverts`
                          : `${table.minCovers} à ${table.maxCovers} couverts`}
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--muted-foreground)]">
                    {area ? area.name : "Salle principale"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
