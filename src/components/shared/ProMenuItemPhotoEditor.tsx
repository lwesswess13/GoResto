"use client";

import { useState, useTransition } from "react";
import { updateMenuItemImage } from "@/modules/pro/cockpit-actions";
import { ImagePlus, Check, Loader2 } from "lucide-react";

interface ProMenuItemPhotoEditorProps {
  itemId: string;
  currentUrl: string;
}

export function ProMenuItemPhotoEditor({
  itemId,
  currentUrl,
}: ProMenuItemPhotoEditorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState(currentUrl);
  const [isPending, startTransition] = useTransition();

  const handleSave = () => {
    startTransition(async () => {
      const res = await updateMenuItemImage(itemId, url);
      if (res.success) {
        setIsOpen(false);
      } else {
        alert(res.error || "Erreur de sauvegarde");
      }
    });
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="text-[11px] font-semibold text-[#D94E28] hover:underline inline-flex items-center gap-1"
      >
        <ImagePlus className="h-3 w-3" />
        {currentUrl ? "Modifier la photo" : "Ajouter une photo"}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5 mt-1">
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://... URL photo"
        className="text-[11px] px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] w-full"
      />
      <button
        type="button"
        disabled={isPending}
        onClick={handleSave}
        className="p-1 rounded-lg bg-[#D94E28] text-white hover:bg-[#B83D1B] transition-colors disabled:opacity-50"
      >
        {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => setIsOpen(false)}
        className="text-[10px] text-[var(--muted-foreground)] hover:underline"
      >
        Annuler
      </button>
    </div>
  );
}
