"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  UploadCloud,
  Trash2,
  Plus,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Image as ImageIcon,
} from "lucide-react";
import {
  ExtractedMenuCategoryDTO,
} from "@/lib/ai/menu-scanner";
import {
  importScannedMenuAction,
  scanMenuPhotosAction,
} from "@/modules/pro/menu-import-actions";

interface MenuImportAiClientProps {
  restaurantId: string;
  restaurantName: string;
}

export function MenuImportAiClient({
  restaurantId,
  restaurantName,
}: MenuImportAiClientProps) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [estimateCost, setEstimateCost] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<ExtractedMenuCategoryDTO[] | null>(
    null
  );
  const [importedSummary, setImportedSummary] = useState<{
    categoriesCount: number;
    itemsCount: number;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const selected = Array.from(e.target.files ?? []).slice(0, 5);
    setFiles(selected);
  };

  const handleAnalyze = async () => {
    if (files.length === 0) return;
    setScanning(true);
    setError(null);

    const formData = new FormData();
    formData.set("restaurantId", restaurantId);
    for (const f of files) {
      formData.append("files", f);
    }

    const res = await scanMenuPhotosAction(formData);
    setScanning(false);

    if (res.success && res.data) {
      setCategories(res.data.categories);
    } else {
      setError(res.error ?? "Impossible d'analyser les photos.");
    }
  };

  const updateCategoryName = (catIdx: number, name: string) => {
    setCategories((prev) =>
      prev
        ? prev.map((c, i) => (i === catIdx ? { ...c, name } : c))
        : null
    );
  };

  const updateItemField = (
    catIdx: number,
    itemIdx: number,
    patch: Partial<ExtractedMenuCategoryDTO["items"][number]>
  ) => {
    setCategories((prev) =>
      prev
        ? prev.map((c, i) =>
            i === catIdx
              ? {
                  ...c,
                  items: c.items.map((it, j) =>
                    j === itemIdx ? { ...it, ...patch } : it
                  ),
                }
              : c
          )
        : null
    );
  };

  const removeItem = (catIdx: number, itemIdx: number) => {
    setCategories((prev) =>
      prev
        ? prev
            .map((c, i) =>
              i === catIdx
                ? { ...c, items: c.items.filter((_, j) => j !== itemIdx) }
                : c
            )
            .filter((c) => c.items.length > 0)
        : null
    );
  };

  const addEmptyItem = (catIdx: number) => {
    setCategories((prev) =>
      prev
        ? prev.map((c, i) =>
            i === catIdx
              ? {
                  ...c,
                  items: [
                    ...c.items,
                    { name: "", description: "", priceDzd: 0, allergens: [] },
                  ],
                }
              : c
          )
        : null
    );
  };

  const handleImportAll = async () => {
    if (!categories || categories.length === 0) return;
    setImporting(true);
    setError(null);

    const res = await importScannedMenuAction({
      restaurantId,
      categories,
      estimateCostPercent: estimateCost ? 33 : 0,
    });

    setImporting(false);
    if (res.success) {
      setImportedSummary({
        categoriesCount: res.categoriesCount ?? 0,
        itemsCount: res.itemsCount ?? 0,
      });
      router.refresh();
    } else {
      setError(res.error ?? "Erreur lors de l'importation.");
    }
  };

  if (importedSummary) {
    return (
      <div className="rounded-3xl border border-emerald-500/30 bg-[#1A1715] p-8 text-center space-y-4">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h2 className="text-xl font-extrabold text-[#F6F2EB]">
          Menu importé avec succès !
        </h2>
        <p className="text-sm text-[#A8A095]">
          {importedSummary.itemsCount} plat(s) et {importedSummary.categoriesCount}{" "}
          nouvelle(s) catégorie(s) ajoutés pour {restaurantName}.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.push("/pro/menu")}
            className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-[#0F0E0D]"
          >
            Voir ma carte
          </button>
          <button
            type="button"
            onClick={() => {
              setImportedSummary(null);
              setCategories(null);
              setFiles([]);
            }}
            className="rounded-xl border border-white/10 px-5 py-2.5 text-xs font-bold text-[#F6F2EB]"
          >
            Scanner une autre page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Étape 1 : Upload des photos */}
      <div className="rounded-3xl border border-white/10 bg-[#1A1715] p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#F6F2EB]">
              1. Photographiez votre carte papier
            </h2>
            <p className="text-xs text-[#A8A095]">
              JPG, PNG ou WebP (max 10 Mo par photo, jusqu&apos;à 5 pages).
            </p>
          </div>
          <button
            type="button"
            disabled={files.length === 0 || scanning}
            onClick={handleAnalyze}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 hover:brightness-110 disabled:opacity-40 cursor-pointer"
          >
            {scanning ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{scanning ? "Analyse IA en cours…" : "Analyser la carte avec l'IA"}</span>
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/15 bg-[#12100E] p-8 text-center transition hover:border-amber-500/50">
          <UploadCloud className="mb-2 h-8 w-8 text-[#F59E0B]" />
          <span className="text-sm font-bold text-[#F6F2EB]">
            Cliquez pour sélectionner vos photos de menu
          </span>
          <span className="mt-1 text-xs text-[#A8A095]">
            {files.length > 0
              ? `${files.length} fichier(s) sélectionné(s)`
              : "Pages d'entrées, plats, desserts, boissons…"}
          </span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {files.map((f) => (
              <span
                key={f.name}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#12100E] px-3 py-1 text-xs text-[#F6F2EB]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span className="max-w-[180px] truncate">{f.name}</span>
              </span>
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Étape 2 : Prévisualisation & Édition rapide */}
      {categories && (
        <div className="rounded-3xl border border-amber-500/20 bg-[#1A1715] p-6 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-4">
            <div>
              <h2 className="text-base font-extrabold text-[#F6F2EB]">
                2. Vérifiez et ajustez avant import
              </h2>
              <p className="text-xs text-[#A8A095]">
                {categories.reduce((sum, c) => sum + c.items.length, 0)} plat(s)
                détecté(s) dans {categories.length} catégorie(s).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#12100E] px-3 py-2 text-[11px] font-semibold text-[#F6F2EB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={estimateCost}
                  onChange={(e) => setEstimateCost(e.target.checked)}
                  className="accent-[#F59E0B]"
                />
                <span>Pré-remplir coût matière (33%)</span>
              </label>

              <button
                type="button"
                disabled={importing}
                onClick={handleImportAll}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 py-2.5 text-xs font-extrabold text-[#0F0E0D] shadow-lg shadow-amber-500/20 hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Tout importer en 1 clic</span>
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {categories.map((cat, catIdx) => (
              <div
                key={catIdx}
                className="rounded-2xl border border-white/10 bg-[#12100E] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => updateCategoryName(catIdx, e.target.value)}
                    aria-label="Nom de la catégorie"
                    className="rounded-xl border border-white/10 bg-[#1A1715] px-3 py-1.5 text-sm font-extrabold text-[#F59E0B] focus:border-[#F59E0B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addEmptyItem(catIdx)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-bold text-[#F6F2EB] hover:border-amber-500/40"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Ajouter un plat</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {cat.items.map((item, itemIdx) => (
                    <div
                      key={itemIdx}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-white/5 bg-[#1A1715] p-3 sm:grid-cols-12 sm:items-center"
                    >
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          updateItemField(catIdx, itemIdx, {
                            name: e.target.value,
                          })
                        }
                        placeholder="Nom du plat"
                        className="sm:col-span-3 rounded-lg border border-white/10 bg-[#12100E] px-2.5 py-1.5 text-xs font-bold text-[#F6F2EB]"
                      />
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updateItemField(catIdx, itemIdx, {
                            description: e.target.value,
                          })
                        }
                        placeholder="Description courte"
                        className="sm:col-span-4 rounded-lg border border-white/10 bg-[#12100E] px-2.5 py-1.5 text-xs text-[#A8A095]"
                      />
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          value={item.priceDzd}
                          onChange={(e) =>
                            updateItemField(catIdx, itemIdx, {
                              priceDzd: Math.max(
                                0,
                                parseInt(e.target.value || "0", 10) || 0
                              ),
                            })
                          }
                          className="w-full rounded-lg border border-white/10 bg-[#12100E] px-2.5 py-1.5 text-xs font-extrabold text-[#F59E0B] tabular-nums"
                        />
                        <span className="text-[10px] font-bold text-[#A8A095]">
                          DA
                        </span>
                      </div>
                      <input
                        type="text"
                        value={item.allergens.join(", ")}
                        onChange={(e) =>
                          updateItemField(catIdx, itemIdx, {
                            allergens: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Allergènes"
                        className="sm:col-span-2 rounded-lg border border-white/10 bg-[#12100E] px-2.5 py-1.5 text-xs text-[#A8A095]"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(catIdx, itemIdx)}
                        aria-label="Supprimer ce plat"
                        className="sm:col-span-1 flex items-center justify-center rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
