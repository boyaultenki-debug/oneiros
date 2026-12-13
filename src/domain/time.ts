/** Calculs de temps. Règle d'or : la durée vient TOUJOURS des timestamps. */

export const TIME_ZONE = 'Europe/Paris';
/** En dessous : on demande si la session doit être annulée. */
export const MIN_SESSION_MS = 60_000;
/** Au-dessus : on demande confirmation avant d'enregistrer. */
export const MAX_SESSION_MINUTES = 16 * 60;

function toMs(iso: string): number {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) throw new Error(`Date invalide : ${iso}`);
  return ms;
}

export function elapsedMs(startISO: string, endISO: string): number {
  return toMs(endISO) - toMs(startISO);
}

/**
 * Durée en minutes entières (arrondie), jamais négative.
 * Calculée en UTC : insensible à minuit et aux changements d'heure.
 */
export function durationMinutes(startISO: string, endISO: string): number {
  return Math.max(0, Math.round(elapsedMs(startISO, endISO) / 60_000));
}

export type SessionCheck = 'ok' | 'tooShort' | 'tooLong';

/** Classe une session : trop courte (< 1 min, ou horloge revenue en arrière), trop longue (> 16 h) ou normale. */
export function checkSession(startISO: string, endISO: string): SessionCheck {
  const ms = elapsedMs(startISO, endISO);
  if (ms < MIN_SESSION_MS) return 'tooShort';
  if (ms / 60_000 > MAX_SESSION_MINUTES) return 'tooLong';
  return 'ok';
}

/** 465 → « 7 h 45 », 480 → « 8 h 00 », 45 → « 45 min ». */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

/** Version lisible par un lecteur d'écran : « 7 heures 45 minutes ». */
export function formatDurationLong(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} heure${h > 1 ? 's' : ''}`);
  if (m > 0 || h === 0) parts.push(`${m} minute${m > 1 ? 's' : ''}`);
  return parts.join(' ');
}

const timeFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

/** « 23:10 » à l'heure de Paris. */
export function formatClock(iso: string): string {
  return timeFmt.format(new Date(iso));
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const dayYearFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const yearFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, year: 'numeric' });

/**
 * Libellé d'une nuit, basé sur le jour du réveil à Paris : « dimanche 13 décembre ».
 * L'année est ajoutée si elle diffère de celle de `nowISO`.
 */
export function formatNightDay(wakeISO: string, nowISO: string = new Date().toISOString()): string {
  const d = new Date(wakeISO);
  const sameYear = yearFmt.format(d) === yearFmt.format(new Date(nowISO));
  return (sameYear ? dayFmt : dayYearFmt).format(d);
}

/** Date locale Paris au format AAAA-MM-JJ (pour les noms de fichiers). */
export function isoDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}
