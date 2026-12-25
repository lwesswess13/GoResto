import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const ALGIERS_TZ = "Africa/Algiers";

/**
 * Retourne la date/heure murale actuelle à Alger (Africa/Algiers, UTC+1).
 */
export function toAlgiersZonedDate(date: Date): Date {
  return toZonedTime(date, ALGIERS_TZ);
}

/**
 * Formate une date en "YYYY-MM-DD" dans le fuseau horaire d'Alger.
 */
export function formatAlgiersDateKey(date: Date): string {
  const zoned = toZonedTime(date, ALGIERS_TZ);
  const y = zoned.getFullYear();
  const m = String(zoned.getMonth() + 1).padStart(2, "0");
  const d = String(zoned.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Construit un instant UTC exact à partir d'une date (ou "YYYY-MM-DD") et d'une heure "HH:mm"
 * interprétés dans le fuseau horaire d'Alger (Africa/Algiers).
 */
export function buildAlgiersDateTime(
  dateInput: Date | string,
  timeHHmm = "00:00"
): Date {
  const dateKey =
    typeof dateInput === "string"
      ? dateInput.slice(0, 10)
      : formatAlgiersDateKey(dateInput);
  const [hRaw, mRaw] = timeHHmm.split(":").map(Number);
  const hh = String(Number.isFinite(hRaw) ? hRaw : 0).padStart(2, "0");
  const mm = String(Number.isFinite(mRaw) ? mRaw : 0).padStart(2, "0");
  return fromZonedTime(`${dateKey}T${hh}:${mm}:00`, ALGIERS_TZ);
}

/**
 * Retourne les bornes UTC de début/fin de journée à Alger ainsi que le jour de semaine (0..6).
 */
export function getAlgiersDayBounds(dateInput: Date | string): {
  dayStart: Date;
  dayEnd: Date;
  dayOfWeek: number;
} {
  const dateKey =
    typeof dateInput === "string"
      ? dateInput.slice(0, 10)
      : formatAlgiersDateKey(dateInput);
  const dayStart = fromZonedTime(`${dateKey}T00:00:00.000`, ALGIERS_TZ);
  const dayEnd = fromZonedTime(`${dateKey}T23:59:59.999`, ALGIERS_TZ);
  const dayOfWeek = toZonedTime(dayStart, ALGIERS_TZ).getDay();
  return { dayStart, dayEnd, dayOfWeek };
}
