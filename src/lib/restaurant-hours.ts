export interface RestaurantHourEntry {
  dayOfWeek: number;
  isClosed: boolean;
  lunchOpen: string | null;
  lunchClose: string | null;
  dinnerOpen: string | null;
  dinnerClose: string | null;
}

export interface RestaurantClosureEntry {
  startDate: Date;
  endDate: Date;
}

export interface RestaurantOpenStatus {
  isOpen: boolean;
  nextOpenLabel: string | null;
}

const DAYS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

function parseTimeToMinutes(timeStr: string | null): number | null {
  if (!timeStr) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function isWithinRange(
  nowMin: number,
  openStr: string | null,
  closeStr: string | null
): boolean {
  const openMin = parseTimeToMinutes(openStr);
  const closeMin = parseTimeToMinutes(closeStr);
  if (openMin === null || closeMin === null) return false;
  if (closeMin >= openMin) {
    return nowMin >= openMin && nowMin < closeMin;
  }
  // Service qui dépasse minuit (ex: 19:00 -> 01:00)
  return nowMin >= openMin;
}

export function getRestaurantOpenStatus(
  hours: RestaurantHourEntry[],
  closures: RestaurantClosureEntry[],
  now: Date = new Date()
): RestaurantOpenStatus {
  // Vérifier d'abord les fermetures exceptionnelles
  const isExceptionallyClosed = closures.some((c) => {
    const start = new Date(c.startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(c.endDate);
    end.setHours(23, 59, 59, 999);
    return now >= start && now <= end;
  });

  if (isExceptionallyClosed) {
    return { isOpen: false, nextOpenLabel: null };
  }

  // Si aucun horaire configuré, on ne bloque pas par défaut
  if (hours.length === 0) {
    return { isOpen: true, nextOpenLabel: null };
  }

  const todayDow = now.getDay();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayHours = hours.find((h) => h.dayOfWeek === todayDow);

  if (todayHours && !todayHours.isClosed) {
    if (
      isWithinRange(nowMin, todayHours.lunchOpen, todayHours.lunchClose) ||
      isWithinRange(nowMin, todayHours.dinnerOpen, todayHours.dinnerClose)
    ) {
      return { isOpen: true, nextOpenLabel: null };
    }
  }

  // Vérifier si le service du soir de la veille déborde après minuit
  const yesterdayDow = (todayDow + 6) % 7;
  const yesterdayHours = hours.find((h) => h.dayOfWeek === yesterdayDow);
  if (yesterdayHours && !yesterdayHours.isClosed) {
    const dinnerOpen = parseTimeToMinutes(yesterdayHours.dinnerOpen);
    const dinnerClose = parseTimeToMinutes(yesterdayHours.dinnerClose);
    if (
      dinnerOpen !== null &&
      dinnerClose !== null &&
      dinnerClose < dinnerOpen &&
      nowMin < dinnerClose
    ) {
      return { isOpen: true, nextOpenLabel: null };
    }
  }

  // Calculer la prochaine heure d'ouverture
  let nextOpenLabel: string | null = null;
  if (todayHours && !todayHours.isClosed) {
    const lunchOpenMin = parseTimeToMinutes(todayHours.lunchOpen);
    const dinnerOpenMin = parseTimeToMinutes(todayHours.dinnerOpen);
    if (lunchOpenMin !== null && nowMin < lunchOpenMin && todayHours.lunchOpen) {
      nextOpenLabel = `Aujourd'hui à ${todayHours.lunchOpen}`;
    } else if (
      dinnerOpenMin !== null &&
      nowMin < dinnerOpenMin &&
      todayHours.dinnerOpen
    ) {
      nextOpenLabel = `Aujourd'hui à ${todayHours.dinnerOpen}`;
    }
  }

  if (!nextOpenLabel) {
    for (let offset = 1; offset <= 7; offset++) {
      const dow = (todayDow + offset) % 7;
      const dayCfg = hours.find((h) => h.dayOfWeek === dow);
      if (dayCfg && !dayCfg.isClosed) {
        const firstOpen = dayCfg.lunchOpen || dayCfg.dinnerOpen;
        if (firstOpen) {
          const dayLabel = offset === 1 ? "Demain" : DAYS_FR[dow];
          nextOpenLabel = `${dayLabel} à ${firstOpen}`;
          break;
        }
      }
    }
  }

  return { isOpen: false, nextOpenLabel };
}
