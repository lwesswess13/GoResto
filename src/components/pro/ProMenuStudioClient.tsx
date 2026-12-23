"use client";

import { useState, useTransition } from "react";
import { PrepStation } from "@prisma/client";
import {
  UtensilsCrossed,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Camera,
  Sparkles,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  XCircle,
  Loader2,
  FolderPlus,
  FileText,
} from "lucide-react";
import { formatDZD } from "@/lib/algeria-formatters";
import { ProMenuItemPhotoEditor } from "@/components/shared/ProMenuItemPhotoEditor";
import {
  createMenuCategory,
  updateMenuCategory,
  deleteMenuCategory,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleItemAvailability,
  importTranscribedMenuAction,
} from "@/modules/pro/menu-actions";
import type { TranscribedMenuCategory } from "@/modules/pro/menu-transcription";

export interface StudioMenuItem {
  id: string;
  categoryId: string;
  nameFr: string;
  nameAr: string | null;
  description: string | null;
  priceDZD: number;
  imageUrl: string | null;
  isAvailable: boolean;
  station: PrepStation;
}

export interface StudioMenuCategory {
  id: string;
  nameFr: string;
  nameAr: string | null;
  sortOrder: number;
  items: StudioMenuItem[];
}

interface ProMenuStudioClientProps {
  restaurantId: string;
  restaurantName: string;
  categories: StudioMenuCategory[];
}

const STATION_LABELS: Record<PrepStation, string> = {
  HOT_KITCHEN: "Cuisine chaude",
  COLD_KITCHEN: "Cuisine froide / Entrées",
  BAR: "Bar / Boissons",
  PASTRY: "Desserts / Pâtisserie",
  GRILL: "Grillades",
};

export function ProMenuStudioClient({
  restaurantId,
  restaurantName,
  categories,
}: ProMenuStudioClientProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(
    null
  );

  // Ajout / édition de catégorie
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatFr, setNewCatFr] = useState("");
  const [newCatAr, setNewCatAr] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatFr, setEditCatFr] = useState("");
  const [editCatAr, setEditCatAr] = useState("");

  // Ajout / édition de plat
  const [showAddItem, setShowAddItem] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemForm, setEditItemForm] = useState<{
    categoryId: string;
    nameFr: string;
    nameAr: string;
    description: string;
    priceDZD: string;
    station: PrepStation;
    isAvailable: boolean;
  } | null>(null);

  // Studio d'import par photo
  const [showPhotoImporter, setShowPhotoImporter] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [uploadedMenuPhotoUrl, setUploadedMenuPhotoUrl] = useState<string | null>(null);
  const [rawMenuText, setRawMenuText] = useState("");
  const [transcriptionNotice, setTranscriptionNotice] = useState<string | null>(null);
  const [draftCategories, setDraftCategories] = useState<TranscribedMenuCategory[]>([]);

  const activeCategory =
    categories.find((c) => c.id === activeCategoryId) ?? categories[0] ?? null;

  const showStatus = (type: "ok" | "err", msg: string) => {
    setFeedback({ type, msg });
  };

  // --- Actions Catégories ---
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatFr.trim()) return;
    startTransition(async () => {
      const res = await createMenuCategory({
        restaurantId,
        nameFr: newCatFr,
        nameAr: newCatAr || null,
      });
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur lors de la création.");
        return;
      }
      setNewCatFr("");
      setNewCatAr("");
      setShowNewCategory(false);
      if (res.categoryId) setActiveCategoryId(res.categoryId);
      showStatus("ok", res.message ?? "Catégorie créée.");
    });
  };

  const handleSaveCategoryEdit = (catId: string) => {
    if (!editCatFr.trim()) return;
    startTransition(async () => {
      const res = await updateMenuCategory({
        categoryId: catId,
        nameFr: editCatFr,
        nameAr: editCatAr || null,
      });
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur lors de la modification.");
        return;
      }
      setEditingCatId(null);
      showStatus("ok", res.message ?? "Catégorie mise à jour.");
    });
  };

  const handleMoveCategory = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const current = categories[index];
    const swapWith = categories[targetIndex];
    startTransition(async () => {
      await Promise.all([
        updateMenuCategory({
          categoryId: current.id,
          nameFr: current.nameFr,
          nameAr: current.nameAr,
          sortOrder: targetIndex,
        }),
        updateMenuCategory({
          categoryId: swapWith.id,
          nameFr: swapWith.nameFr,
          nameAr: swapWith.nameAr,
          sortOrder: index,
        }),
      ]);
    });
  };

  const handleDeleteCategory = (cat: StudioMenuCategory) => {
    const count = cat.items.length;
    const warning =
      count > 0
        ? `Supprimer la catégorie "${cat.nameFr}" et ses ${count} plat(s) ?`
        : `Supprimer la catégorie "${cat.nameFr}" ?`;
    if (!confirm(warning)) return;

    startTransition(async () => {
      const res = await deleteMenuCategory(cat.id);
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur de suppression.");
        return;
      }
      if (activeCategoryId === cat.id) {
        const remaining = categories.filter((c) => c.id !== cat.id);
        setActiveCategoryId(remaining[0]?.id ?? "");
      }
      showStatus("ok", res.message ?? "Catégorie supprimée.");
    });
  };

  // --- Actions Plats ---
  const handleAddItem = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const formEl = e.currentTarget;
    startTransition(async () => {
      const res = await createMenuItem(formData);
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur lors de l'ajout.");
        return;
      }
      formEl.reset();
      setShowAddItem(false);
      showStatus("ok", res.message ?? "Plat ajouté.");
    });
  };

  const startEditingItem = (item: StudioMenuItem) => {
    setEditingItemId(item.id);
    setEditItemForm({
      categoryId: item.categoryId,
      nameFr: item.nameFr,
      nameAr: item.nameAr ?? "",
      description: item.description ?? "",
      priceDZD: String(item.priceDZD),
      station: item.station,
      isAvailable: item.isAvailable,
    });
  };

  const handleSaveItemEdit = (itemId: string) => {
    if (!editItemForm) return;
    const price = Number(editItemForm.priceDZD);
    if (!editItemForm.nameFr.trim() || !Number.isFinite(price) || price <= 0) {
      showStatus("err", "Veuillez saisir un nom et un prix en DA valide.");
      return;
    }

    startTransition(async () => {
      const res = await updateMenuItem({
        itemId,
        categoryId: editItemForm.categoryId,
        nameFr: editItemForm.nameFr,
        nameAr: editItemForm.nameAr || null,
        description: editItemForm.description || null,
        priceDZD: Math.round(price),
        station: editItemForm.station,
        isAvailable: editItemForm.isAvailable,
      });
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur lors de la mise à jour.");
        return;
      }
      setEditingItemId(null);
      setEditItemForm(null);
      showStatus("ok", res.message ?? "Plat mis à jour.");
    });
  };

  const handleToggleItem = (itemId: string) => {
    startTransition(async () => {
      const res = await toggleItemAvailability(itemId);
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur de disponibilité.");
        return;
      }
      showStatus("ok", res.message ?? "Disponibilité mise à jour.");
    });
  };

  const handleDeleteItem = (item: StudioMenuItem) => {
    if (!confirm(`Supprimer définitivement "${item.nameFr}" ?`)) return;
    startTransition(async () => {
      const res = await deleteMenuItem(item.id);
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur de suppression.");
        return;
      }
      showStatus("ok", res.message ?? "Plat supprimé.");
    });
  };

  // --- Studio Transcription Photo / Texte -> Menu GoResto ---
  const handlePhotoUploadForTranscription = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setTranscribing(true);
    setTranscriptionNotice(null);

    try {
      const fd = new FormData();
      fd.append("restaurantId", restaurantId);
      fd.append("file", file);

      const response = await fetch("/api/pro/menu/transcribe", {
        method: "POST",
        body: fd,
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        showStatus("err", data.error ?? "Impossible d'analyser la photo.");
        return;
      }

      if (data.imageUrl) {
        setUploadedMenuPhotoUrl(data.imageUrl);
      }

      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setDraftCategories(data.categories);
        setTranscriptionNotice(
          `${data.categories.length} catégorie(s) extraites automatiquement depuis la photo ! Vérifiez et ajustez ci-dessous avant de publier.`
        );
      } else {
        setTranscriptionNotice(
          data.notice ??
            "Photo chargée. Collez le texte de votre menu ou ajoutez vos plats dans l'aperçu ci-contre."
        );
        if (draftCategories.length === 0) {
          setDraftCategories([
            {
              nameFr: "Entrées",
              nameAr: null,
              items: [
                {
                  nameFr: "Salade César",
                  nameAr: null,
                  description: null,
                  priceDZD: 950,
                  station: "COLD_KITCHEN",
                },
              ],
            },
          ]);
        }
      }
    } catch {
      showStatus("err", "Erreur réseau lors de l'envoi de la photo.");
    } finally {
      setTranscribing(false);
      e.target.value = "";
    }
  };

  const handleParseRawText = async () => {
    if (!rawMenuText.trim()) return;
    setTranscribing(true);
    setTranscriptionNotice(null);
    try {
      const fd = new FormData();
      fd.append("restaurantId", restaurantId);
      fd.append("rawText", rawMenuText);

      const response = await fetch("/api/pro/menu/transcribe", {
        method: "POST",
        body: fd,
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        showStatus("err", data.error ?? "Impossible d'analyser le texte.");
        return;
      }

      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setDraftCategories(data.categories);
        setTranscriptionNotice(
          `${data.categories.length} catégorie(s) structurée(s) au format GoResto.`
        );
      } else {
        setTranscriptionNotice(
          "Aucun plat avec prix détecté. Vérifiez que chaque ligne contient un prix en DA (ex: Pizza Margherita - 1100 DA)."
        );
      }
    } catch {
      showStatus("err", "Erreur réseau lors de l'analyse.");
    } finally {
      setTranscribing(false);
    }
  };

  const handleImportDraftMenu = () => {
    const validCategories = draftCategories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((i) => i.nameFr.trim() && i.priceDZD > 0),
      }))
      .filter((cat) => cat.nameFr.trim() && cat.items.length > 0);

    if (validCategories.length === 0) {
      showStatus("err", "Ajoutez au moins une catégorie avec un plat valide.");
      return;
    }

    startTransition(async () => {
      const res = await importTranscribedMenuAction({
        restaurantId,
        categories: validCategories,
      });
      if (!res.success) {
        showStatus("err", res.error ?? "Erreur lors de l'importation.");
        return;
      }
      setDraftCategories([]);
      setRawMenuText("");
      setUploadedMenuPhotoUrl(null);
      setShowPhotoImporter(false);
      showStatus("ok", res.message ?? "Carte importée avec succès !");
    });
  };

  return (
    <div className="space-y-6 text-[var(--foreground)]">
      {/* En-tête + Actions principales */}
      <div className="border-b border-[var(--border)] pb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <UtensilsCrossed className="h-7 w-7 text-[#D94E28]" />
            <span>Studio Carte &amp; Menu — {restaurantName}</span>
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            Créez vos catégories, gérez vos plats en Dinars Algériens (DA) ou importez directement une photo de votre menu papier.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowPhotoImporter((prev) => !prev);
              setShowNewCategory(false);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#121212] text-[#FFF8F0] dark:bg-[#FFF8F0] dark:text-[#121212] text-xs font-extrabold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
          >
            <Camera className="h-4 w-4 text-[#D94E28]" />
            <span>Importer depuis une photo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowNewCategory((prev) => !prev);
              setShowPhotoImporter(false);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Nouvelle catégorie</span>
          </button>
        </div>
      </div>

      {/* Feedback global */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 p-3.5 rounded-xl text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
              : "bg-[#D94E28]/10 text-[#D94E28] border-[#D94E28]/20"
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Formulaire Nouvelle Catégorie */}
      {showNewCategory && (
        <form
          onSubmit={handleCreateCategory}
          className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Ajouter une catégorie à la carte</h2>
            <button
              type="button"
              onClick={() => setShowNewCategory(false)}
              className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
            >
              Annuler
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1">Nom (Français) *</label>
              <input
                type="text"
                required
                value={newCatFr}
                onChange={(e) => setNewCatFr(e.target.value)}
                placeholder="Ex: Grillades au feu de bois"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs outline-none focus:border-[#D94E28]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Nom (Arabe - Optionnel)</label>
              <input
                type="text"
                dir="rtl"
                value={newCatAr}
                onChange={(e) => setNewCatAr(e.target.value)}
                placeholder="مثال: مشويات على الفحم"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs outline-none focus:border-[#D94E28]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isPending ? "Création..." : "Créer la catégorie"}
            </button>
          </div>
        </form>
      )}

      {/* Studio Import & Transcription Photo -> Menu GoResto */}
      {showPhotoImporter && (
        <section className="p-5 sm:p-6 rounded-2xl bg-[var(--card)] border-2 border-[#D94E28]/30 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D94E28]/10 text-[#D94E28] text-[11px] font-extrabold uppercase tracking-wider mb-1">
                <Sparkles className="h-3.5 w-3.5" />
                Transcription Photo &amp; Texte
              </div>
              <h2 className="text-base sm:text-lg font-extrabold">
                Numériser votre carte papier en menu GoResto
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPhotoImporter(false)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-bold hover:bg-[var(--input-bg)] cursor-pointer"
            >
              Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Colonne gauche : Upload photo + Coller texte */}
            <div className="lg:col-span-5 space-y-4">
              <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-[var(--border)] hover:border-[#D94E28] bg-[var(--input-bg)] cursor-pointer transition-colors text-center">
                {transcribing ? (
                  <Loader2 className="h-8 w-8 text-[#D94E28] animate-spin mb-2" />
                ) : (
                  <Camera className="h-8 w-8 text-[#D94E28] mb-2" />
                )}
                <span className="text-xs font-extrabold">
                  {transcribing
                    ? "Analyse du menu en cours..."
                    : "Téléverser une photo de votre menu"}
                </span>
                <span className="text-[11px] text-[var(--muted-foreground)] mt-1">
                  JPG, PNG ou WEBP (max 10 Mo)
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUploadForTranscription}
                  disabled={transcribing}
                  className="hidden"
                />
              </label>

              {uploadedMenuPhotoUrl && (
                <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-black/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadedMenuPhotoUrl}
                    alt="Photo de la carte importée"
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold">
                  <FileText className="h-3.5 w-3.5 text-[#D94E28]" />
                  <span>Ou coller / dicter le texte du menu</span>
                </label>
                <textarea
                  rows={6}
                  value={rawMenuText}
                  onChange={(e) => setRawMenuText(e.target.value)}
                  placeholder={`Exemple :\nENTRÉES\nChorba Frik - 450 DA\nBourek Viande (2 pièces) - 350 DA\n\nGRILLADES\nBrochettes Mixtes - 1600 DA\nCôtelettes d'agneau - 2200 DA`}
                  className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs font-mono outline-none focus:border-[#D94E28]"
                />
                <button
                  type="button"
                  disabled={transcribing || !rawMenuText.trim()}
                  onClick={handleParseRawText}
                  className="w-full py-2 rounded-xl bg-[var(--foreground)] text-[var(--background)] text-xs font-extrabold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  Structurer ce texte au format GoResto
                </button>
              </div>
            </div>

            {/* Colonne droite : Aperçu éditable GoResto */}
            <div className="lg:col-span-7 space-y-4">
              {transcriptionNotice && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 font-medium">
                  {transcriptionNotice}
                </div>
              )}

              {draftCategories.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center p-8 rounded-2xl border border-[var(--border)] bg-[var(--input-bg)] text-center text-xs text-[var(--muted-foreground)]">
                  <Sparkles className="h-7 w-7 text-[#D94E28]/60 mb-2" />
                  <p className="font-semibold text-[var(--foreground)]">
                    Aperçu GoResto prêt pour validation
                  </p>
                  <p className="mt-1 max-w-sm">
                    Envoyez une photo de votre carte ou collez votre texte à gauche pour générer automatiquement les catégories et les prix en DA.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Aperçu éditable ({draftCategories.reduce((s, c) => s + c.items.length, 0)} plats)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCategories((prev) => [
                          ...prev,
                          {
                            nameFr: "Nouvelle catégorie",
                            nameAr: null,
                            items: [
                              {
                                nameFr: "Nouveau plat",
                                nameAr: null,
                                description: null,
                                priceDZD: 1000,
                                station: "HOT_KITCHEN",
                              },
                            ],
                          },
                        ])
                      }
                      className="text-xs font-bold text-[#D94E28] hover:underline cursor-pointer"
                    >
                      + Ajouter une catégorie
                    </button>
                  </div>

                  <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                    {draftCategories.map((cat, catIdx) => (
                      <div
                        key={catIdx}
                        className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={cat.nameFr}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftCategories((prev) =>
                                prev.map((c, i) => (i === catIdx ? { ...c, nameFr: val } : c))
                              );
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-extrabold text-[#D94E28]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftCategories((prev) =>
                                prev.map((c, i) =>
                                  i === catIdx
                                    ? {
                                        ...c,
                                        items: [
                                          ...c.items,
                                          {
                                            nameFr: "Nouveau plat",
                                            nameAr: null,
                                            description: null,
                                            priceDZD: 800,
                                            station: "HOT_KITCHEN",
                                          },
                                        ],
                                      }
                                    : c
                                )
                              )
                            }
                            className="px-2 py-1.5 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[11px] font-bold hover:border-[#D94E28] cursor-pointer"
                          >
                            + Plat
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftCategories((prev) =>
                                prev.filter((_, i) => i !== catIdx)
                              )
                            }
                            className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                            title="Retirer cette catégorie"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="space-y-2">
                          {cat.items.map((item, itemIdx) => (
                            <div
                              key={itemIdx}
                              className="grid grid-cols-12 gap-2 items-center bg-[var(--card)] p-2 rounded-lg border border-[var(--border)]"
                            >
                              <input
                                type="text"
                                value={item.nameFr}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftCategories((prev) =>
                                    prev.map((c, ci) =>
                                      ci === catIdx
                                        ? {
                                            ...c,
                                            items: c.items.map((it, ii) =>
                                              ii === itemIdx ? { ...it, nameFr: val } : it
                                            ),
                                          }
                                        : c
                                    )
                                  );
                                }}
                                placeholder="Nom du plat"
                                className="col-span-5 px-2 py-1 rounded border border-[var(--border)] bg-[var(--input-bg)] text-xs font-semibold"
                              />
                              <input
                                type="number"
                                min={10}
                                value={item.priceDZD}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setDraftCategories((prev) =>
                                    prev.map((c, ci) =>
                                      ci === catIdx
                                        ? {
                                            ...c,
                                            items: c.items.map((it, ii) =>
                                              ii === itemIdx ? { ...it, priceDZD: val } : it
                                            ),
                                          }
                                        : c
                                    )
                                  );
                                }}
                                className="col-span-3 px-2 py-1 rounded border border-[var(--border)] bg-[var(--input-bg)] text-xs font-mono font-bold"
                              />
                              <select
                                value={item.station}
                                onChange={(e) => {
                                  const val = e.target.value as PrepStation;
                                  setDraftCategories((prev) =>
                                    prev.map((c, ci) =>
                                      ci === catIdx
                                        ? {
                                            ...c,
                                            items: c.items.map((it, ii) =>
                                              ii === itemIdx ? { ...it, station: val } : it
                                            ),
                                          }
                                        : c
                                    )
                                  );
                                }}
                                className="col-span-3 px-1.5 py-1 rounded border border-[var(--border)] bg-[var(--input-bg)] text-[11px]"
                              >
                                {Object.entries(STATION_LABELS).map(([k, label]) => (
                                  <option key={k} value={k}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftCategories((prev) =>
                                    prev.map((c, ci) =>
                                      ci === catIdx
                                        ? {
                                            ...c,
                                            items: c.items.filter((_, ii) => ii !== itemIdx),
                                          }
                                        : c
                                    )
                                  )
                                }
                                className="col-span-1 flex justify-center text-rose-500 hover:bg-rose-500/10 p-1 rounded cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleImportDraftMenu}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      {isPending
                        ? "Publication..."
                        : "Valider et publier sur ma carte GoResto"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* État vide si aucune catégorie */}
      {categories.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
          <UtensilsCrossed className="h-10 w-10 text-[#D94E28] mx-auto opacity-80" />
          <h2 className="text-base font-extrabold">Votre carte est encore vide</h2>
          <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
            Commencez par créer une catégorie (ex: Entrées, Grillades, Pizzas, Boissons) ou importez directement une photo de votre menu papier.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Barre d'onglets des catégories */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
            {categories.map((cat, idx) => {
              const isSelected = activeCategory?.id === cat.id;
              return (
                <div key={cat.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategoryId(cat.id);
                      setShowAddItem(false);
                      setEditingItemId(null);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#D94E28] text-white shadow-xs"
                        : "bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:border-[#D94E28]/50"
                    }`}
                  >
                    {cat.nameFr}
                    <span className="ml-1.5 opacity-75 text-[10px]">
                      ({cat.items.length})
                    </span>
                  </button>
                  {isSelected && (
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0 || isPending}
                        onClick={() => handleMoveCategory(idx, -1)}
                        title="Monter"
                        className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === categories.length - 1 || isPending}
                        onClick={() => handleMoveCategory(idx, 1)}
                        title="Descendre"
                        className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Contenu de la catégorie active */}
          {activeCategory && (
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
              {/* En-tête catégorie active (édition / ajout plat / suppression) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                {editingCatId === activeCategory.id ? (
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editCatFr}
                      onChange={(e) => setEditCatFr(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs font-bold"
                    />
                    <input
                      type="text"
                      dir="rtl"
                      value={editCatAr}
                      onChange={(e) => setEditCatAr(e.target.value)}
                      placeholder="الاسم بالعربية"
                      className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryEdit(activeCategory.id)}
                      disabled={isPending}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="px-2.5 py-1.5 rounded-xl border border-[var(--border)] text-xs cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <div>
                    <h2 className="text-base font-extrabold text-[#D94E28] uppercase tracking-wider flex items-center gap-2">
                      <span>{activeCategory.nameFr}</span>
                      {activeCategory.nameAr && (
                        <span dir="rtl" className="text-sm font-semibold text-[var(--muted-foreground)]">
                          — {activeCategory.nameAr}
                        </span>
                      )}
                    </h2>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddItem((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter un plat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(activeCategory.id);
                      setEditCatFr(activeCategory.nameFr);
                      setEditCatAr(activeCategory.nameAr ?? "");
                    }}
                    className="p-2 rounded-xl border border-[var(--border)] hover:bg-[var(--input-bg)] cursor-pointer"
                    title="Renommer la catégorie"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(activeCategory)}
                    className="p-2 rounded-xl border border-[var(--border)] text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    title="Supprimer la catégorie"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Formulaire Ajout de Plat */}
              {showAddItem && (
                <form
                  onSubmit={handleAddItem}
                  className="p-4 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] space-y-3"
                >
                  <input type="hidden" name="categoryId" value={activeCategory.id} />
                  <h3 className="text-xs font-extrabold">
                    Nouveau plat dans &laquo; {activeCategory.nameFr} &raquo;
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      name="nameFr"
                      required
                      placeholder="Nom du plat (FR) *"
                      className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs outline-none focus:border-[#D94E28]"
                    />
                    <input
                      type="text"
                      name="nameAr"
                      dir="rtl"
                      placeholder="اسم الطبق (AR - optionnel)"
                      className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs outline-none focus:border-[#D94E28]"
                    />
                    <input
                      type="number"
                      name="priceDZD"
                      required
                      min={10}
                      placeholder="Prix en DA (ex: 1200) *"
                      className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-mono outline-none focus:border-[#D94E28]"
                    />
                    <select
                      name="station"
                      defaultValue="HOT_KITCHEN"
                      className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs outline-none focus:border-[#D94E28]"
                    >
                      {Object.entries(STATION_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    name="description"
                    rows={2}
                    placeholder="Description, ingrédients, accompagnement..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs outline-none focus:border-[#D94E28]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddItem(false)}
                      className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="px-4 py-1.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isPending ? "Enregistrement..." : "Ajouter à la carte"}
                    </button>
                  </div>
                </form>
              )}

              {/* Liste des plats */}
              {activeCategory.items.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--muted-foreground)] rounded-xl border border-dashed border-[var(--border)]">
                  Aucun plat dans cette catégorie. Cliquez sur &laquo; Ajouter un plat &raquo; ci-dessus.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeCategory.items.map((item) => {
                    const isEditingThis = editingItemId === item.id && editItemForm;

                    if (isEditingThis) {
                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl border-2 border-[#D94E28]/40 bg-[var(--input-bg)] space-y-3"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editItemForm.nameFr}
                              onChange={(e) =>
                                setEditItemForm({ ...editItemForm, nameFr: e.target.value })
                              }
                              placeholder="Nom FR"
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-bold"
                            />
                            <input
                              type="text"
                              dir="rtl"
                              value={editItemForm.nameAr}
                              onChange={(e) =>
                                setEditItemForm({ ...editItemForm, nameAr: e.target.value })
                              }
                              placeholder="الاسم بالعربية"
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="number"
                              min={10}
                              value={editItemForm.priceDZD}
                              onChange={(e) =>
                                setEditItemForm({ ...editItemForm, priceDZD: e.target.value })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-mono font-bold"
                            />
                            <select
                              value={editItemForm.station}
                              onChange={(e) =>
                                setEditItemForm({
                                  ...editItemForm,
                                  station: e.target.value as PrepStation,
                                })
                              }
                              className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs"
                            >
                              {Object.entries(STATION_LABELS).map(([k, label]) => (
                                <option key={k} value={k}>
                                  {label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editItemForm.categoryId}
                              onChange={(e) =>
                                setEditItemForm({
                                  ...editItemForm,
                                  categoryId: e.target.value,
                                })
                              }
                              className="px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.nameFr}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            value={editItemForm.description}
                            onChange={(e) =>
                              setEditItemForm({
                                ...editItemForm,
                                description: e.target.value,
                              })
                            }
                            placeholder="Description..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItemId(null);
                                setEditItemForm(null);
                              }}
                              className="px-3 py-1 rounded-lg border border-[var(--border)] text-xs cursor-pointer"
                            >
                              Annuler
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleSaveItemEdit(item.id)}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Enregistrer
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] flex gap-4 items-start transition-opacity ${
                          !item.isAvailable ? "opacity-65" : ""
                        }`}
                      >
                        <div className="h-20 w-20 rounded-xl bg-zinc-800 overflow-hidden shrink-0 border border-[var(--border)]">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.nameFr}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-[var(--muted-foreground)] text-[10px] text-center p-1">
                              Pas de photo
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <h3 className="font-bold text-xs truncate">
                                {item.nameFr}
                              </h3>
                              {item.nameAr && (
                                <p dir="rtl" className="text-[11px] text-[var(--muted-foreground)]">
                                  {item.nameAr}
                                </p>
                              )}
                            </div>
                            <span className="font-mono text-xs font-extrabold text-[#D94E28] shrink-0">
                              {formatDZD(item.priceDZD)}
                            </span>
                          </div>

                          <p className="text-[11px] text-[var(--muted-foreground)] line-clamp-2">
                            {item.description || "Aucune description."}
                          </p>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleToggleItem(item.id)}
                              disabled={isPending}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                                item.isAvailable
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {item.isAvailable ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> Disponible
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-3 w-3" /> Épuisé
                                </>
                              )}
                            </button>

                            <span className="px-2 py-0.5 rounded-full bg-[var(--card)] border border-[var(--border)] text-[10px] text-[var(--muted-foreground)]">
                              {STATION_LABELS[item.station]}
                            </span>

                            <button
                              type="button"
                              onClick={() => startEditingItem(item)}
                              className="p-1 rounded-lg hover:bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer"
                              title="Modifier le plat"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                              title="Supprimer le plat"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="pt-1">
                            <ProMenuItemPhotoEditor
                              itemId={item.id}
                              currentUrl={item.imageUrl || ""}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
