"use client";

import { useState, useTransition } from "react";
import { updateRestaurantHours } from "@/modules/pro/hours-actions";
import { Clock, Users, Save, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

const DAYS_NAMES = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

interface HourRow {
  dayOfWeek: number;
  isClosed: boolean;
  lunchOpen: string | null;
  lunchClose: string | null;
  dinnerOpen: string | null;
  dinnerClose: string | null;
}

interface HoursManagerClientProps {
  restaurantId: string;
  initialCapacity: number;
  initialHours: HourRow[];
}

export function HoursManagerClient({
  restaurantId,
  initialCapacity,
  initialHours,
}: HoursManagerClientProps) {
  const [capacity, setCapacity] = useState<number>(initialCapacity);
  const [hours, setHours] = useState<HourRow[]>(() => {
    // S'assurer que les 7 jours de 0 à 6 sont initialisés
    return Array.from({ length: 7 }, (_, i) => {
      const existing = initialHours.find((h) => h.dayOfWeek === i);
      return (
        existing ?? {
          dayOfWeek: i,
          isClosed: false,
          lunchOpen: "12:00",
          lunchClose: "15:00",
          dinnerOpen: "19:00",
          dinnerClose: "23:00",
        }
      );
    });
  });

  const [isPending, startTransition] = useTransition();
  const [statusMessage, setStatusMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const handleDayChange = (
    dayOfWeek: number,
    field: keyof HourRow,
    value: string | boolean | null
  ) => {
    setHours((prev) =>
      prev.map((row) => (row.dayOfWeek === dayOfWeek ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      const res = await updateRestaurantHours(restaurantId, capacity, hours);
      if (res.success) {
        setStatusMessage({ text: res.message ?? "Modifications enregistrées." });
      } else {
        setStatusMessage({ text: res.error ?? "Erreur lors de l'enregistrement.", error: true });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {statusMessage && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center gap-2 ${
            statusMessage.error
              ? "bg-rose-50 text-rose-700 border border-rose-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {statusMessage.error ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Configuration de la capacité */}
      <div className="bg-card border border-border p-6 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#D94E28]/10 text-[#D94E28]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              Capacité maximale de la salle
            </h2>
            <p className="text-xs text-muted-foreground">
              Nombre total de couverts acceptés en simultané sur un même créneau de service.
            </p>
          </div>
        </div>

        <div className="max-w-xs">
          <label className="block text-xs font-semibold text-foreground mb-1">
            Nombre de places assises
          </label>
          <input
            type="number"
            min="5"
            max="1000"
            value={capacity}
            onChange={(e) => setCapacity(parseInt(e.target.value, 10) || 0)}
            className="w-full text-sm font-semibold px-3 py-2 bg-background text-foreground border border-border rounded-lg focus:outline-none focus:border-[#D94E28]"
            required
          />
        </div>
      </div>

      {/* Grille des 7 jours */}
      <div className="bg-card border border-border rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#D94E28]" />
          <h2 className="text-base font-bold text-foreground">
            Services & Jours d&apos;ouverture
          </h2>
        </div>

        <div className="divide-y divide-border">
          {hours.map((row) => (
            <div
              key={row.dayOfWeek}
              className={`p-4 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                row.isClosed ? "bg-muted/40" : "bg-card"
              }`}
            >
              {/* Nom du jour et bascule Fermé */}
              <div className="w-40 shrink-0">
                <span className="font-bold text-sm text-foreground block">
                  {DAYS_NAMES[row.dayOfWeek]}
                </span>
                <label className="inline-flex items-center gap-2 mt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.isClosed}
                    onChange={(e) =>
                      handleDayChange(row.dayOfWeek, "isClosed", e.target.checked)
                    }
                    className="rounded border-border text-[#D94E28] focus:ring-[#D94E28]"
                  />
                  <span className="text-xs text-muted-foreground">
                    {row.isClosed ? "Fermé toute la journée" : "Ouvert"}
                  </span>
                </label>
              </div>

              {/* Créneaux Midi et Soir */}
              {!row.isClosed ? (
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Service Midi */}
                  <div className="bg-muted/50 p-3 rounded-xl border border-border space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">
                      Service Midi
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={row.lunchOpen ?? ""}
                        onChange={(e) =>
                          handleDayChange(
                            row.dayOfWeek,
                            "lunchOpen",
                            e.target.value || null
                          )
                        }
                        className="text-xs px-2 py-1.5 bg-background text-foreground border border-border rounded-lg"
                      />
                      <span className="text-xs text-muted-foreground">à</span>
                      <input
                        type="time"
                        value={row.lunchClose ?? ""}
                        onChange={(e) =>
                          handleDayChange(
                            row.dayOfWeek,
                            "lunchClose",
                            e.target.value || null
                          )
                        }
                        className="text-xs px-2 py-1.5 bg-background text-foreground border border-border rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Service Soir */}
                  <div className="bg-muted/50 p-3 rounded-xl border border-border space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">
                      Service Soir
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={row.dinnerOpen ?? ""}
                        onChange={(e) =>
                          handleDayChange(
                            row.dayOfWeek,
                            "dinnerOpen",
                            e.target.value || null
                          )
                        }
                        className="text-xs px-2 py-1.5 bg-background text-foreground border border-border rounded-lg"
                      />
                      <span className="text-xs text-muted-foreground">à</span>
                      <input
                        type="time"
                        value={row.dinnerClose ?? ""}
                        onChange={(e) =>
                          handleDayChange(
                            row.dayOfWeek,
                            "dinnerClose",
                            e.target.value || null
                          )
                        }
                        className="text-xs px-2 py-1.5 bg-background text-foreground border border-border rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 text-xs text-muted-foreground italic py-3">
                  Aucun service configuré pour ce jour.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bouton d'enregistrement flottant ou en bas de page */}
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D94E28] text-white text-sm font-bold shadow-xs hover:bg-[#B83D1B] transition-colors disabled:opacity-50"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Enregistrement en cours...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Enregistrer les horaires</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
