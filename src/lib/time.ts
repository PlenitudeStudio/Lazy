/** Utilitaires de dates et d'heures (format "HH:MM", dates "YYYY-MM-DD"). */

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((v) => parseInt(v, 10));
  return h * 60 + (m || 0);
}

export function toHHMM(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function durationHours(start: string, end: string): number {
  return (toMinutes(end) - toMinutes(start)) / 60;
}

/** 7.5 -> "7h30", 8 -> "8h" */
export function formatHours(hours: number): string {
  const sign = hours < 0 ? "-" : "";
  const total = Math.round(Math.abs(hours) * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${sign}${h}h` : `${sign}${h}h${String(m).padStart(2, "0")}`;
}

/** 7.5 -> "+7h30" (utilisé pour la colonne des écarts d'heures) */
export function formatDelta(hours: number): string {
  if (Math.abs(hours) < 0.01) return "0h";
  return hours > 0 ? `+${formatHours(hours)}` : formatHours(hours);
}

export function parseDate(day: string): Date {
  const [y, m, d] = day.split("-").map((v) => parseInt(v, 10));
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, amount: number): string {
  const date = parseDate(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatDate(date);
}

/** 1 = lundi ... 7 = dimanche */
export function isoWeekday(day: string): number {
  const wd = parseDate(day).getUTCDay();
  return wd === 0 ? 7 : wd;
}

/** Lundi de la semaine contenant `day`. */
export function weekStartOf(day: string): string {
  return addDays(day, -(isoWeekday(day) - 1));
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/**
 * Fuseau de l'établissement. L'hébergeur exécute le code en UTC : sans cela,
 * entre minuit et 2 h du matin, l'application croit être encore la veille et
 * « demain » désigne le mauvais jour pour la cuisine.
 */
export const TIME_ZONE = process.env.APP_TIMEZONE || "Europe/Paris";

/** Date du jour telle qu'elle est vécue dans le fuseau donné. */
export function dayInTimeZone(instant: Date, timeZone: string = TIME_ZONE): string {
  // « fr-CA » produit directement le format AAAA-MM-JJ
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function todayISO(): string {
  return dayInTimeZone(new Date());
}

/**
 * Date issue d'une adresse ou d'un formulaire : une valeur absente ou
 * fantaisiste ne doit pas faire échouer la page.
 */
export function safeDay(value: string | undefined | null, fallback?: string): string {
  const backup = fallback ?? todayISO();
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return backup;
  const parsed = parseDate(value);
  if (Number.isNaN(parsed.getTime())) return backup;
  // un mois 13 ou un 45e jour se reporteraient silencieusement sur une autre date
  return formatDate(parsed) === value ? value : backup;
}

const FR_MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

export function formatDayFr(day: string, withYear = false): string {
  const d = parseDate(day);
  const base = `${d.getUTCDate()} ${FR_MONTHS[d.getUTCMonth()]}`;
  return withYear ? `${base} ${d.getUTCFullYear()}` : base;
}

export function formatDayShortFr(day: string): string {
  const d = parseDate(day);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Arrondi aux 15 minutes les plus proches. */
export function roundQuarter(minutes: number): number {
  return Math.round(minutes / 15) * 15;
}
