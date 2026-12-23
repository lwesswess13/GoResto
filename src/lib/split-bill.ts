/**
 * Répartition d'une addition en parts égales (en DA entiers, sans centimes perdus).
 * Les premiers convives absorbent le reliquat d'1 DA.
 */
export function splitEqually(totalDZD: number, people: number): number[] {
  const total = Math.max(0, Math.round(totalDZD));
  const n = Math.max(1, Math.floor(people));
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

export interface BillLine {
  id: string;
  totalPriceDZD: number;
}

/** Somme des lignes sélectionnées par un convive ("je paie ce que j'ai mangé") */
export function sumSelectedLines(lines: BillLine[], selectedIds: string[]): number {
  const set = new Set(selectedIds);
  return lines
    .filter((l) => set.has(l.id))
    .reduce((sum, l) => sum + Math.max(0, Math.round(l.totalPriceDZD)), 0);
}
