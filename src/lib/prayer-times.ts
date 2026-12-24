/**
 * Horaires de rupture du jeûne (Maghrib) calculés localement, sans API.
 * Algorithme solaire NOAA simplifié — précision ~1 minute en Algérie.
 */

export const ALGERIA_UTC_OFFSET_HOURS = 1; // Africa/Algiers : UTC+1, pas d'heure d'été

/** Coordonnées approximatives des chefs-lieux des 58 wilayas (code -> [lat, lng]) */
export const WILAYA_COORDINATES: Record<string, [number, number]> = {
  "01": [27.87, -0.29], "02": [36.16, 1.33], "03": [33.8, 2.87], "04": [35.87, 7.11],
  "05": [35.56, 6.17], "06": [36.75, 5.06], "07": [34.85, 5.73], "08": [31.62, -2.22],
  "09": [36.47, 2.83], "10": [36.37, 3.9], "11": [22.79, 5.52], "12": [35.4, 8.12],
  "13": [34.88, -1.32], "14": [35.37, 1.32], "15": [36.71, 4.05], "16": [36.75, 3.06],
  "17": [34.67, 3.26], "18": [36.82, 5.77], "19": [36.19, 5.41], "20": [34.83, 0.15],
  "21": [36.88, 6.91], "22": [35.19, -0.63], "23": [36.9, 7.77], "24": [36.46, 7.43],
  "25": [36.37, 6.61], "26": [36.26, 2.75], "27": [35.93, 0.09], "28": [35.7, 4.54],
  "29": [35.4, 0.14], "30": [31.95, 5.33], "31": [35.7, -0.63], "32": [33.68, 1.02],
  "33": [26.48, 8.47], "34": [36.07, 4.76], "35": [36.76, 3.48], "36": [36.77, 8.31],
  "37": [27.67, -8.15], "38": [35.61, 1.81], "39": [33.37, 6.86], "40": [35.43, 7.14],
  "41": [36.29, 7.95], "42": [36.59, 2.45], "43": [36.45, 6.26], "44": [36.26, 1.97],
  "45": [33.27, -0.31], "46": [35.3, -1.14], "47": [32.49, 3.67], "48": [35.74, 0.56],
  "49": [29.26, 0.24], "50": [21.33, 0.95], "51": [34.42, 5.07], "52": [30.13, -2.17],
  "53": [27.2, 2.47], "54": [19.57, 5.77], "55": [33.1, 6.06], "56": [24.55, 9.48],
  "57": [33.95, 5.92], "58": [30.58, 2.88],
};

const DEFAULT_COORDS: [number, number] = WILAYA_COORDINATES["16"];

export function resolveCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
  wilayaCode?: string | null
): [number, number] {
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  ) {
    return [latitude, longitude];
  }
  if (wilayaCode && WILAYA_COORDINATES[wilayaCode]) {
    return WILAYA_COORDINATES[wilayaCode];
  }
  return DEFAULT_COORDS;
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;
const normalize = (v: number, max: number) => ((v % max) + max) % max;

function dayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / 86400000);
}

/**
 * Heure du coucher du soleil en minutes depuis minuit (heure locale Algérie).
 * @param dateStr format YYYY-MM-DD
 */
export function computeSunsetLocalMinutes(
  dateStr: string,
  latitude: number,
  longitude: number
): number | null {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;

  const N = dayOfYear(y, m, d);
  const lngHour = longitude / 15;
  const t = N + (18 - lngHour) / 24;
  const M = 0.9856 * t - 3.289;
  const L = normalize(
    M + 1.916 * Math.sin(toRad(M)) + 0.02 * Math.sin(toRad(2 * M)) + 282.634,
    360
  );

  let RA = normalize(toDeg(Math.atan(0.91764 * Math.tan(toRad(L)))), 360);
  RA += Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90;
  RA /= 15;

  const sinDec = 0.39782 * Math.sin(toRad(L));
  const cosDec = Math.cos(Math.asin(sinDec));
  const zenith = 90.833;
  const cosH =
    (Math.cos(toRad(zenith)) - sinDec * Math.sin(toRad(latitude))) /
    (cosDec * Math.cos(toRad(latitude)));

  if (cosH < -1 || cosH > 1) return null;

  const H = toDeg(Math.acos(cosH)) / 15;
  const T = H + RA - 0.06571 * t - 6.622;
  const UT = normalize(T - lngHour, 24);
  const localHours = normalize(UT + ALGERIA_UTC_OFFSET_HOURS, 24);

  return Math.round(localHours * 60);
}

/** Heure estimée du Maghrib (Ftour) = coucher du soleil + marge de précaution */
export function computeMaghribLocalMinutes(
  dateStr: string,
  latitude: number,
  longitude: number,
  offsetMinutes = 3
): number | null {
  const sunset = computeSunsetLocalMinutes(dateStr, latitude, longitude);
  if (sunset === null) return null;
  return sunset + offsetMinutes;
}

export function minutesToHHmm(totalMinutes: number): string {
  const safe = normalize(Math.round(totalMinutes), 24 * 60);
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Date du jour au format YYYY-MM-DD dans le fuseau Africa/Algiers */
export function todayInAlgiers(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Retourne le mois et le jour du calendrier hégirien (Umm al-Qura) */
export function getHijriMonthDay(date: Date): { month: number; day: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura", {
      timeZone: "Africa/Algiers",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    if (!Number.isFinite(month) || !Number.isFinite(day)) return null;
    return { month, day };
  } catch {
    return null;
  }
}

/** Vrai si la date tombe pendant le mois de Ramadan (mois hégirien n°9) */
export function isRamadan(date: Date = new Date()): boolean {
  return getHijriMonthDay(date)?.month === 9;
}
