"use client";

import { useState, useTransition } from "react";
import { formatPriceDZD } from "@/lib/utils";
import {
  toggleItemAvailability,
  createMenuItem,
  deleteMenuItem,
} from "@/modules/pro/menu-actions";
import {
  UtensilsCrossed,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";

interface MenuItem {
  id: string;
  nameFr: string;
  nameAr: string | null;
  description: string | null;
  priceDZD: number;
  isAvailable: boolean;
}

interface MenuCategory {
  id: string;
  nameFr: string;
  nameAr: string | null;
  items: MenuItem[];
}

interface MenuManagerClientProps {
  categories: MenuCategory[];
}

export function MenuManagerClient({ categories }: MenuManagerClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [isPending, startTransition] = useTransition();
  const [showAddForm, setShowAddForm] = useState(false);

  const handleToggle = (itemId: string) => {
    startTransition(async () => {
      const res = await toggleItemAvailability(itemId);
      if (!res.success) {
        alert(res.error);
      }
    });
  };

  const handleDelete = (itemId: string, name: string) => {
    if (!confirm(`Supprimer définitivement "${name}" ?`)) return;
    startTransition(async () => {
      const res = await deleteMenuItem(itemId);
      if (!res.success) {
        alert(res.error);
      }
    });
  };

  const activeCategoryData = categories.find((c) => c.id === selectedCategory);

  return (
    <div className="space-y-6">
      {/* Onglets des catégories */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCategory(cat.id);
              setShowAddForm(false);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              selectedCategory === cat.id
                ? "bg-[#D94E28] text-white shadow-xs"
                : "bg-card border border-border text-foreground hover:bg-muted"
            }`}
          >
            {cat.nameFr} ({cat.items.length})
          </button>
        ))}
      </div>

      {activeCategoryData && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {activeCategoryData.nameFr}
              </h2>
              {activeCategoryData.nameAr && (
                <p className="text-xs text-muted-foreground" dir="rtl">
                  {activeCategoryData.nameAr}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D94E28] text-white text-xs font-semibold shadow-xs hover:bg-[#B83D1B] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? "Fermer" : "Nouveau Plat"}</span>
            </button>
          </div>

          {/* Formulaire d'ajout rapide */}
          {showAddForm && (
            <form
              action={async (formData) => {
                startTransition(async () => {
                  const res = await createMenuItem(formData);
                  if (res.success) {
                    setShowAddForm(false);
                  } else {
                    alert(res.error);
                  }
                });
              }}
              className="bg-card border border-border p-5 rounded-2xl shadow-xs space-y-4"
            >
              <input type="hidden" name="categoryId" value={activeCategoryData.id} />

              <h3 className="text-sm font-bold text-foreground">
                Ajouter un plat dans &quot;{activeCategoryData.nameFr}&quot;
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Nom du plat (Français) *
                  </label>
                  <input
                    type="text"
                    name="nameFr"
                    required
                    placeholder="Ex: Bourek aux crevettes"
                    className="w-full text-xs px-3 py-2 bg-background text-foreground border border-border rounded-lg focus:outline-none focus:border-[#D94E28]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Nom du plat (Arabe - optionnel)
                  </label>
                  <input
                    type="text"
                    name="nameAr"
                    dir="rtl"
                    placeholder="بوراك بالجمبري"
                    className="w-full text-xs px-3 py-2 bg-background text-foreground border border-border rounded-lg focus:outline-none focus:border-[#D94E28]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Prix en Dinar Algérien (DA) *
                  </label>
                  <input
                    type="number"
                    name="priceDZD"
                    required
                    min="50"
                    placeholder="Ex: 1200"
                    className="w-full text-xs px-3 py-2 bg-background text-foreground border border-border rounded-lg focus:outline-none focus:border-[#D94E28]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Description ou ingrédients
                  </label>
                  <input
                    type="text"
                    name="description"
                    placeholder="Description courte..."
                    className="w-full text-xs px-3 py-2 bg-background text-foreground border border-border rounded-lg focus:outline-none focus:border-[#D94E28]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-1.5 bg-[#D94E28] text-white text-xs font-semibold rounded-lg hover:bg-[#B83D1B] transition-colors disabled:opacity-50"
                >
                  {isPending ? "Enregistrement..." : "Ajouter le plat"}
                </button>
              </div>
            </form>
          )}

          {/* Grille des plats de la catégorie */}
          {activeCategoryData.items.length === 0 ? (
            <div className="p-8 text-center bg-card border border-border rounded-2xl text-xs text-muted-foreground">
              Aucun plat dans cette catégorie. Cliquez sur &quot;Nouveau Plat&quot; pour en ajouter un.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeCategoryData.items.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-xl border bg-card flex items-center justify-between gap-4 transition-opacity ${
                    item.isAvailable
                      ? "border-border"
                      : "border-border opacity-60 bg-muted/50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground truncate">
                        {item.nameFr}
                      </span>
                      <span className="text-xs font-bold text-[#D94E28] whitespace-nowrap">
                        {formatPriceDZD(item.priceDZD)}[cite: 1]
                      </span>
                    </div>

                    {item.nameAr && (
                      <p className="text-xs text-[#777777] mt-0.5" dir="rtl">
                        {item.nameAr}
                      </p>
                    )}

                    {item.description && (
                      <p className="text-xs text-[#777777] truncate mt-1">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggle(item.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        item.isAvailable
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                          : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                      }`}
                      title={
                        item.isAvailable
                          ? "Cliquer pour marquer en rupture"
                          : "Cliquer pour marquer disponible"
                      }
                    >
                      {item.isAvailable ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Disponible</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" />
                          <span>Épuisé</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(item.id, item.nameFr)}
                      className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Supprimer ce plat"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
