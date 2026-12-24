"use client";

import { useState, useTransition, useRef } from "react";
import { addRestaurantPhoto, deleteRestaurantPhoto } from "@/modules/pro/cockpit-actions";
import { Trash2, Plus, Star, AlertCircle, Loader2, UploadCloud, CheckCircle2 } from "lucide-react";

interface PhotoItem {
  id: string;
  url: string;
  altText: string;
  isCover: boolean;
}

interface ProPhotoManagerClientProps {
  restaurantId: string;
  initialPhotos: PhotoItem[];
}

export function ProPhotoManagerClient({
  restaurantId,
  initialPhotos,
}: ProPhotoManagerClientProps) {
  const [photos, setPhotos] = useState<PhotoItem[]>(initialPhotos);
  const [newAlt, setNewAlt] = useState("");
  const [isCover, setIsCover] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setErrorMessage(null);
    }
  };

  const handleAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedFile) {
      setErrorMessage("Veuillez sélectionner une photo depuis votre appareil.");
      return;
    }

    try {
      setIsUploading(true);
      // 1. Upload vers notre API locale
      const formData = new FormData();
      formData.append("file", selectedFile);

      const resUpload = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData = await resUpload.json();
      if (!uploadData.success || !uploadData.url) {
        throw new Error(uploadData.error || "Erreur lors de l'envoi de la photo.");
      }

      // 2. Enregistrement en base de données
      startTransition(async () => {
        const res = await addRestaurantPhoto(restaurantId, uploadData.url, newAlt, isCover);
        if (res.success) {
          setPhotos([
            {
              id: Math.random().toString(),
              url: uploadData.url,
              altText: newAlt,
              isCover,
            },
            ...photos,
          ]);
          setSelectedFile(null);
          setPreviewUrl(null);
          setNewAlt("");
          setIsCover(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        } else {
          setErrorMessage(res.error || "Erreur d'ajout en base.");
        }
      });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Erreur réseau");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = (photoId: string) => {
    if (photos.length <= 5) {
      setErrorMessage("Action bloquée : votre établissement doit conserver au minimum 5 photos.");
      return;
    }

    if (!confirm("Voulez-vous supprimer cette photo ?")) return;

    startTransition(async () => {
      const res = await deleteRestaurantPhoto(photoId, restaurantId);
      if (res.success) {
        setPhotos(photos.filter((p) => p.id !== photoId));
      } else {
        setErrorMessage(res.error || "Erreur lors de la suppression.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Formulaire d'upload direct depuis l'appareil */}
      <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-2xl shadow-xs space-y-4">
        <h3 className="font-bold text-sm">Ajouter une photo depuis votre appareil</h3>
        <form onSubmit={handleAddPhoto} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold mb-1">Fichier image</label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[var(--border)] hover:border-[#D94E28] rounded-xl p-4 text-center cursor-pointer flex flex-col items-center justify-center min-h-[120px] transition-colors bg-[var(--input-bg)]"
              >
                {previewUrl ? (
                  <div className="flex items-center gap-3">
                    <img src={previewUrl} alt="Aperçu" className="h-16 w-16 object-cover rounded-lg" />
                    <span className="text-emerald-500 font-bold flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" /> Photo prête
                    </span>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="h-6 w-6 text-[#D94E28] mb-1" />
                    <span className="font-semibold text-xs">Cliquez pour choisir un document ou prendre une photo</span>
                    <span className="text-[10px] text-[var(--muted-foreground)]">PNG, JPG, WEBP</span>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Description / Légende</label>
                <input
                  type="text"
                  placeholder="Ex: Vue sur la terrasse ou salle principale"
                  value={newAlt}
                  onChange={(e) => setNewAlt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--input-bg)] text-[var(--foreground)]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="coverCheck"
                  type="checkbox"
                  checked={isCover}
                  onChange={(e) => setIsCover(e.target.checked)}
                  className="rounded accent-[#D94E28]"
                />
                <label htmlFor="coverCheck" className="cursor-pointer select-none font-medium">
                  Définir comme photo de couverture principale
                </label>
              </div>

              <button
                type="submit"
                disabled={isUploading || isPending || !selectedFile}
                className="w-full py-2.5 bg-[#D94E28] hover:bg-[#B83D1B] text-foreground font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isUploading || isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Téléverser la photo</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Grille des photos existantes */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--border)] bg-card"
          >
            <img
              src={photo.url}
              alt={photo.altText}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            />

            {photo.isCover && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[10px] flex items-center gap-1 shadow-sm">
                <Star className="h-3 w-3 fill-current" /> Couverture
              </span>
            )}

            <button
              type="button"
              onClick={() => handleDelete(photo.id)}
              disabled={photos.length <= 5 || isPending}
              title={photos.length <= 5 ? "Minimum 5 photos requis" : "Supprimer la photo"}
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 hover:bg-rose-600 text-white transition-colors disabled:opacity-40 disabled:hover:bg-black/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
