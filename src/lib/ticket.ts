/**
 * Code court lisible pour l'écran d'appel client et la borne (ex: "A3F2").
 * Dérivé de l'identifiant de commande : aucune donnée personnelle exposée.
 */
export function formatTicketCode(orderId: string): string {
  return orderId.replace(/-/g, "").slice(0, 4).toUpperCase();
}

/**
 * Estimation du temps d'attente (minutes) pour la liste d'attente virtuelle.
 * position : 1 = prochain groupe à installer.
 * Hypothèse : chaque table se libère en moyenne toutes les avgMealMinutes,
 * les rotations étant étalées sur l'ensemble des tables.
 */
export function estimateWaitMinutes(
  position: number,
  avgMealMinutes: number,
  activeTablesCount: number
): number {
  const pos = Math.max(1, Math.floor(position));
  const meal = Math.max(20, Math.round(avgMealMinutes || 90));
  const tables = Math.max(1, Math.floor(activeTablesCount || 1));
  const minutesPerTurn = meal / tables;
  const estimate = Math.ceil(pos * minutesPerTurn);
  // Arrondi aux 5 minutes, minimum 5 min
  return Math.max(5, Math.ceil(estimate / 5) * 5);
}
