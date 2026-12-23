"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Sparkles, Dices, Clock, Ticket, ArrowRight, Volume2 } from "lucide-react";
import { spinElDestinAction } from "@/modules/gamification/actions";
import {
  playRouletteTick,
  playVictoryChime,
  triggerHaptic,
} from "@/lib/gamification-audio";

interface ElDestinRouletteProps {
  wilayas: Array<{ code: string; nameFr: string }>;
}

const WHEEL_SEGMENTS = [
  "Casbah Lounge",
  "Dar El Bahdja",
  "La Madrague",
  "Hydra Bistrot",
  "La Madrague",
  "Tipaza Port",
  "El Biar Grill",
  "Tlemcen Saveurs",
];

const SEGMENT_COLORS = [
  "#D94E28",
  "#121212",
  "#B83D1B",
  "#262626",
  "#D94E28",
  "#121212",
  "#B83D1B",
  "#262626",
];

export function ElDestinRoulette({ wilayas }: ElDestinRouletteProps) {
  const [wilayaCode, setWilayaCode] = useState("");
  const [maxPriceRange, setMaxPriceRange] = useState<number>(3);
  const [ambiance, setAmbiance] = useState("");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [labels, setLabels] = useState<string[]>(WHEEL_SEGMENTS);
  const [result, setResult] = useState<{
    name: string;
    slug: string;
    commune: string;
    wilaya: string;
    priceRange: number;
    suggestedSlot: string;
    privilegeCode: string;
    privilegeLabel: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const handleSpin = () => {
    if (spinning) return;
    setError(null);
    setResult(null);
    setSpinning(true);
    triggerHaptic([15, 30, 15]);

    // Cliquetis sonores réalistes pendant la décélération (3.2s)
    const tickDelays = [
      60, 130, 210, 300, 410, 540, 690, 860, 1060, 1290, 1550, 1850, 2200, 2600,
    ];
    tickDelays.forEach((delay) => {
      setTimeout(() => playRouletteTick(), delay);
    });

    startTransition(async () => {
      const res = await spinElDestinAction({
        wilayaCode: wilayaCode || undefined,
        maxPriceRange,
        ambiance: ambiance || undefined,
      });

      if (!res.success) {
        setSpinning(false);
        setError(res.error);
        return;
      }

      if (res.wheelCandidates.length >= 4) {
        const padded = Array.from({ length: 8 }, (_, i) => {
          const item = res.wheelCandidates[i % res.wheelCandidates.length];
          return item.name;
        });
        setLabels(padded);
      }

      const extraTurns = 5 * 360 + Math.floor(Math.random() * 320);
      setRotation((prev) => prev + extraTurns);

      setTimeout(() => {
        setSpinning(false);
        setResult(res.winner);
        playVictoryChime();
        triggerHaptic([30, 40, 50]);
      }, 3100);
    });
  };

  return (
    <section className="rounded-3xl border border-[#D94E28]/25 bg-gradient-to-br from-[#FFF8F0] via-white to-[#FFF8F0] dark:from-[#121212] dark:via-zinc-900 dark:to-[#121212] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D94E28]/10 text-[#D94E28] text-[11px] font-extrabold uppercase tracking-wider">
            <Dices className="h-3.5 w-3.5" />
            Dé-bloqueur d&apos;Indécision
          </span>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-2 text-[var(--foreground)]">
            La Roulette Gastronomique &laquo; El Destin &raquo;
          </h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Choisissez vos critères, lancez la roue et repartez avec une table disponible + un code privilège éphémère.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">
          <Volume2 className="h-3.5 w-3.5" />
          Effets sonores &amp; haptiques actifs
        </div>
      </div>

      {/* Filtres d'intention */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-bold mb-1 text-[var(--muted-foreground)]">
            Wilaya / Ville
          </label>
          <select
            value={wilayaCode}
            onChange={(e) => setWilayaCode(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
          >
            <option value="">Toute l&apos;Algérie</option>
            {wilayas.map((w) => (
              <option key={w.code} value={w.code}>
                {w.code} — {w.nameFr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold mb-1 text-[var(--muted-foreground)]">
            Budget max (DA)
          </label>
          <select
            value={maxPriceRange}
            onChange={(e) => setMaxPriceRange(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
          >
            <option value={1}>$ — Économique (&lt; 1 500 DA)</option>
            <option value={2}>$$ — Moyen (1 500 - 3 000 DA)</option>
            <option value={3}>$$$ — Confort (3 000 - 5 000 DA)</option>
            <option value={4}>$$$$ — Gastronomique</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold mb-1 text-[var(--muted-foreground)]">
            Ambiance
          </label>
          <select
            value={ambiance}
            onChange={(e) => setAmbiance(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
          >
            <option value="">Toutes ambiances</option>
            <option value="Famille">Famille</option>
            <option value="Grill">Grillades &amp; Viandes</option>
            <option value="Mer">Vue Mer / Poisson</option>
            <option value="Lounge">Lounge / Romantique</option>
          </select>
        </div>
      </div>

      {/* Roue + Résultat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 flex flex-col items-center justify-center relative py-2">
          {/* Pointeur doré */}
          <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-amber-500 z-20 -mb-2 drop-shadow" />

          {/* Disque Roulette */}
          <div className="relative h-64 w-64 sm:h-72 sm:w-72 rounded-full border-4 border-amber-500 shadow-2xl overflow-hidden">
            <svg
              viewBox="0 0 200 200"
              className="h-full w-full"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? "transform 3.1s cubic-bezier(0.17, 0.67, 0.12, 0.99)"
                  : "none",
              }}
            >
              {labels.map((label, idx) => {
                const angle = 45;
                const startAngle = idx * angle - 90;
                const endAngle = startAngle + angle;
                const x1 = 100 + 100 * Math.cos((Math.PI * startAngle) / 180);
                const y1 = 100 + 100 * Math.sin((Math.PI * startAngle) / 180);
                const x2 = 100 + 100 * Math.cos((Math.PI * endAngle) / 180);
                const y2 = 100 + 100 * Math.sin((Math.PI * endAngle) / 180);
                const midAngle = startAngle + angle / 2;

                return (
                  <g key={idx}>
                    <path
                      d={`M100,100 L${x1},${y1} A100,100 0 0,1 ${x2},${y2} Z`}
                      fill={SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}
                      stroke="#F59E0B"
                      strokeWidth="0.8"
                    />
                    <text
                      x="100"
                      y="100"
                      fill="#FFF8F0"
                      fontSize="6.5"
                      fontWeight="bold"
                      textAnchor="middle"
                      transform={`rotate(${midAngle + 90} 100 100) translate(0 -62)`}
                    >
                      {label.slice(0, 14)}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Bouton central */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="absolute inset-0 m-auto h-16 w-16 rounded-full bg-amber-500 hover:bg-amber-400 text-[#121212] font-black text-xs shadow-lg border-2 border-[#FFF8F0] flex items-center justify-center cursor-pointer transition-transform active:scale-95 disabled:opacity-70"
            >
              {spinning ? "..." : "GO !"}
            </button>
          </div>
        </div>

        {/* Panneau Résultat */}
        <div className="lg:col-span-6">
          {error && (
            <div className="p-4 rounded-2xl bg-[#D94E28]/10 border border-[#D94E28]/30 text-xs font-semibold text-[#D94E28]">
              {error}
            </div>
          )}

          {!result && !error && (
            <div className="p-6 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)] text-center space-y-3">
              <Sparkles className="h-8 w-8 text-amber-500 mx-auto" />
              <h3 className="text-sm font-extrabold">Laissez le destin choisir votre table</h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Appuyez sur <strong>GO !</strong> au centre de la roue pour lancer le tirage et débloquer un privilège exclusif.
              </p>
              <button
                type="button"
                onClick={handleSpin}
                disabled={spinning}
                className="px-5 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                {spinning ? "La roue tourne..." : "Lancer El Destin"}
              </button>
            </div>
          )}

          {result && (
            <div className="p-6 rounded-2xl border-2 border-amber-500/60 bg-[var(--card)] shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-extrabold uppercase">
                  ✨ Tirage El Destin
                </span>
                <span className="font-mono font-bold text-xs text-[var(--muted-foreground)]">
                  {"$".repeat(result.priceRange)}
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-[var(--foreground)]">
                  {result.name}
                </h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {result.commune}, {result.wilaya}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--border)] flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#D94E28] shrink-0" />
                  <div>
                    <div className="text-[10px] text-[var(--muted-foreground)]">
                      Prochain créneau conseillé
                    </div>
                    <div className="font-extrabold">{result.suggestedSlot}</div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-[var(--muted-foreground)]">
                      Code Privilège
                    </div>
                    <div className="font-mono font-extrabold text-amber-700 dark:text-amber-300">
                      {result.privilegeCode}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                🎁 {result.privilegeLabel}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/restaurant/${result.slug}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D94E28] hover:bg-[#B83D1B] text-white text-xs font-extrabold transition-colors"
                >
                  <span>Réserver cette table</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={spinning}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border)] text-xs font-bold hover:bg-[var(--input-bg)] cursor-pointer"
                >
                  Relancer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
