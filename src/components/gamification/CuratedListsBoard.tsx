"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Heart, Copy, Plus, Share2, Trophy, ListChecks } from "lucide-react";
import {
  createCuratedListAction,
  likeCuratedListAction,
  duplicateCuratedListAction,
} from "@/modules/gamification/actions";
import { triggerHaptic } from "@/lib/gamification-audio";

export interface CuratedListView {
  id: string;
  title: string;
  description: string | null;
  likesCount: number;
  authorName: string;
  items: Array<{
    id: string;
    restaurantId: string;
    restaurantName: string;
    restaurantSlug: string;
    communeName: string;
    personalTip: string | null;
  }>;
}

interface CuratedListsBoardProps {
  lists: CuratedListView[];
  availableRestaurants: Array<{ id: string; name: string; communeName: string }>;
  topCurators: Array<{ name: string; totalLikes: number; listsCount: number }>;
}

export function CuratedListsBoard({
  lists,
  availableRestaurants,
  topCurators,
}: CuratedListsBoardProps) {
  const [showCreator, setShowCreator] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [personalTip, setPersonalTip] = useState("");
  const [selectedRestoIds, setSelectedRestoIds] = useState<string[]>([]);
  const [likesOverride, setLikesOverride] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggleResto = (id: string) => {
    setSelectedRestoIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await createCuratedListAction({
        title,
        description: description || undefined,
        restaurantIds: selectedRestoIds,
        personalTip: personalTip || undefined,
      });
      if (!res.success) {
        setMsg(res.error);
        return;
      }
      setTitle("");
      setDescription("");
      setPersonalTip("");
      setSelectedRestoIds([]);
      setShowCreator(false);
      setMsg(res.message);
    });
  };

  const handleLike = (listId: string) => {
    triggerHaptic(12);
    startTransition(async () => {
      const res = await likeCuratedListAction(listId);
      if (res.success) {
        setLikesOverride((prev) => ({ ...prev, [listId]: res.likesCount }));
      }
    });
  };

  const handleDuplicate = (listId: string) => {
    setMsg(null);
    startTransition(async () => {
      const res = await duplicateCuratedListAction(listId);
      setMsg(res.success ? res.message : res.error);
    });
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#D94E28]">
            <ListChecks className="h-3.5 w-3.5" />
            Curation Communautaire
          </span>
          <h2 className="text-xl font-black mt-1">
            Les Listes Cuisinées par la Communauté
          </h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Composez vos sélections thématiques, likez, dupliquez et partagez sur WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreator((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Créer ma liste</span>
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {msg}
        </div>
      )}

      {showCreator && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-2xl bg-[var(--input-bg)] border border-[var(--border)] space-y-4"
        >
          <h3 className="text-sm font-extrabold">Nouvelle sélection GoResto</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Meilleures terrasses du vendredi midi"
              className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
            />
            <input
              type="text"
              value={personalTip}
              onChange={(e) => setPersonalTip(e.target.value)}
              placeholder="Conseil d'initié (ex: Demandez la table 4)"
              className="px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Décrivez l'ambiance de votre sélection..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs"
          />
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[var(--muted-foreground)]">
              Sélectionnez les établissements ({selectedRestoIds.length} choisi(s)) :
            </div>
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
              {availableRestaurants.map((r) => {
                const active = selectedRestoIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleResto(r.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                      active
                        ? "bg-[#D94E28] text-white border-[#D94E28]"
                        : "bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]"
                    }`}
                  >
                    {r.name} ({r.communeName})
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreator(false)}
              className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isPending || selectedRestoIds.length === 0}
              className="px-5 py-2 rounded-xl bg-[#D94E28] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              Publier la liste
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Listes publiques */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {lists.length === 0 ? (
            <div className="md:col-span-2 p-8 text-center text-xs text-[var(--muted-foreground)] rounded-2xl border border-dashed border-[var(--border)]">
              Soyez le premier curateur à publier votre sélection gastronomique !
            </div>
          ) : (
            lists.map((list) => {
              const likes = likesOverride[list.id] ?? list.likesCount;
              const shareText = encodeURIComponent(
                `Découvre ma sélection "${list.title}" sur GoResto Algérie : ${list.items
                  .map((i) => i.restaurantName)
                  .join(", ")}`
              );

              return (
                <div
                  key={list.id}
                  className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--input-bg)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                      <span>Par {list.authorName}</span>
                      <span>{list.items.length} adresse(s)</span>
                    </div>
                    <h3 className="font-black text-sm">{list.title}</h3>
                    {list.description && (
                      <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                        {list.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {list.items.slice(0, 4).map((item) => (
                        <Link
                          key={item.id}
                          href={`/restaurant/${item.restaurantSlug}`}
                          className="px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[11px] font-semibold hover:border-[#D94E28]"
                        >
                          {item.restaurantName}
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                    <button
                      type="button"
                      onClick={() => handleLike(list.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D94E28] cursor-pointer"
                    >
                      <Heart className="h-3.5 w-3.5" />
                      <span>{likes}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDuplicate(list.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[11px] font-semibold hover:border-[#D94E28] cursor-pointer"
                        title="Dupliquer dans mes listes"
                      >
                        <Copy className="h-3 w-3" />
                        Dupliquer
                      </button>
                      <a
                        href={`https://wa.me/?text=${shareText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                      >
                        <Share2 className="h-3 w-3" />
                        Partager
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Classement des curateurs */}
        <div className="lg:col-span-4 p-5 rounded-2xl border border-[var(--border)] bg-[var(--input-bg)] space-y-3 h-fit">
          <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <Trophy className="h-4 w-4" />
            Top Curateurs de la Semaine
          </h3>
          {topCurators.length === 0 ? (
            <p className="text-xs text-[var(--muted-foreground)]">
              Le classement hebdomadaire démarre dès la première liste likée.
            </p>
          ) : (
            <div className="space-y-2">
              {topCurators.map((c, idx) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-[#D94E28]">
                      #{idx + 1}
                    </span>
                    <span className="font-bold">{c.name}</span>
                  </div>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    {c.totalLikes} likes • {c.listsCount} liste(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
