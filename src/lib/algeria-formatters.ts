export const ALGERIA_TIMEZONE = "Africa/Algiers";

/**
 * Formate strictement un montant en Dinars Algériens (ex: 2400 -> "2 400 DA")
 */
export function formatDZD(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formattedNumber = new Intl.NumberFormat("fr-DZ", {
    style: "decimal",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  })
    .format(safeAmount)
    .replace(/\u202f/g, " ")
    .replace(/\u00a0/g, " ");

  return `${formattedNumber} DA`;
}

/**
 * Normalise un numéro de téléphone algérien (mobile 05/06/07 ou fixe 021/031/041...) au format E.164 (+213...)
 */
export function normalizeAlgerianPhone(phone: string): string {
  const digitsAndPlus = phone.replace(/[\s\-\.\(\)]/g, "");

  if (digitsAndPlus.startsWith("+213")) {
    const rest = digitsAndPlus.slice(4).replace(/^0+/, "");
    return `+213${rest}`;
  }

  if (digitsAndPlus.startsWith("00213")) {
    const rest = digitsAndPlus.slice(5).replace(/^0+/, "");
    return `+213${rest}`;
  }

  if (digitsAndPlus.startsWith("213") && digitsAndPlus.length >= 11) {
    const rest = digitsAndPlus.slice(3).replace(/^0+/, "");
    return `+213${rest}`;
  }

  if (digitsAndPlus.startsWith("0")) {
    return `+213${digitsAndPlus.slice(1)}`;
  }

  if (/^[567]\d{8}$/.test(digitsAndPlus)) {
    return `+213${digitsAndPlus}`;
  }

  if (/^[234]\d{7}$/.test(digitsAndPlus)) {
    return `+213${digitsAndPlus}`;
  }

  return digitsAndPlus;
}

/**
 * Vérifie si un numéro est un mobile algérien valide (05, 06, 07) ou un fixe algérien valide (020 à 049)
 */
export function isValidAlgerianPhone(phone: string): boolean {
  const normalized = normalizeAlgerianPhone(phone);
  // Mobile : +213 suivi de 5, 6 ou 7 et 8 chiffres (total 9 chiffres après +213)
  const mobileRegex = /^\+213[567]\d{8}$/;
  // Fixe régional (ex: Alger 021/023, Oran 041, Constantine 031) : +213 suivi de 2, 3 ou 4 et 7 chiffres
  const landlineRegex = /^\+213[234]\d{7}$/;

  return mobileRegex.test(normalized) || landlineRegex.test(normalized);
}

/**
 * Formate un numéro algérien pour l'affichage lisible (ex: "+213 550 12 34 56" ou "0550 12 34 56")
 */
export function formatAlgerianPhoneDisplay(
  phone: string,
  useInternational = false
): string {
  const normalized = normalizeAlgerianPhone(phone);
  if (/^\+213[567]\d{8}$/.test(normalized)) {
    const nat = normalized.slice(4);
    if (useInternational) {
      return `+213 ${nat.slice(0, 3)} ${nat.slice(3, 5)} ${nat.slice(5, 7)} ${nat.slice(7, 9)}`;
    }
    return `0${nat.slice(0, 3)} ${nat.slice(3, 5)} ${nat.slice(5, 7)} ${nat.slice(7, 9)}`;
  }
  if (/^\+213[234]\d{7}$/.test(normalized)) {
    const nat = normalized.slice(4);
    if (useInternational) {
      return `+213 ${nat.slice(0, 2)} ${nat.slice(2, 4)} ${nat.slice(4, 6)} ${nat.slice(6, 8)}`;
    }
    return `0${nat.slice(0, 2)} ${nat.slice(2, 4)} ${nat.slice(4, 6)} ${nat.slice(6, 8)}`;
  }
  return phone;
}

/**
 * Retourne la date et l'heure courantes ajustées sur le fuseau Africa/Algiers
 */
export function getAlgiersNow(): Date {
  const now = new Date();
  const algiersString = now.toLocaleString("en-US", {
    timeZone: ALGERIA_TIMEZONE,
  });
  return new Date(algiersString);
}

/**
 * Retourne les bornes de début (00:00:00) et de fin (23:59:59.999) de la journée courante à Alger
 */
export function getAlgiersDayBounds(referenceDate?: Date): {
  startOfDay: Date;
  endOfDay: Date;
} {
  const base = referenceDate ? new Date(referenceDate) : getAlgiersNow();
  const startOfDay = new Date(base);
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date(base);
  endOfDay.setHours(23, 59, 59, 999);

  return { startOfDay, endOfDay };
}

/**
 * Formate une date selon le fuseau horaire Africa/Algiers en français
 */
export function formatAlgiersDateTime(
  date: Date | string,
  options?: Intl.DateTimeFormatOptions
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-DZ", {
    timeZone: ALGERIA_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  }).format(d);
}
