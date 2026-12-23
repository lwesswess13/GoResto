"use client";

import { useState } from "react";
import { UploadCloud, Loader2, Check } from "lucide-react";

interface PhotoUploadInputProps {
  onUploaded: (url: string) => void;
  label?: string;
}

export function PhotoUploadInput({ onUploaded, label = "Choisir ou prendre une photo" }: PhotoUploadInputProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedSuccess, setUploadedSuccess] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadedSuccess(false);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        onUploaded(data.url);
        setUploadedSuccess(true);
      } else {
        alert(data.error || "Erreur lors du téléversement");
      }
    } catch (err) {
      console.error(err);
      alert("Erreur réseau");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-1">
      <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-[var(--border)] rounded-xl cursor-pointer hover:bg-[var(--input-bg)] text-xs font-semibold transition-colors">
        {isUploading ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#D94E28]" />
        ) : uploadedSuccess ? (
          <Check className="h-4 w-4 text-emerald-600" />
        ) : (
          <UploadCloud className="h-4 w-4 text-[#D94E28]" />
        )}
        <span>{isUploading ? "Envoi du fichier..." : uploadedSuccess ? "Photo importée !" : label}</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          disabled={isUploading}
          className="hidden"
        />
      </label>
    </div>
  );
}
