/**
 * Rituel du soir : règles pures (sans React ni navigateur).
 *
 * « Ce soir » = la soirée en cours à Paris. Après minuit on est encore dans la même nuit :
 * la soirée ne bascule sur la suivante qu'à NIGHT_ROLLOVER_HOUR (6 h). Ainsi, à 0 h 30 dans la nuit
 * de vendredi à samedi, « ce soir » est toujours vendredi.
 */
import type { Night } from './types';
import { TIME_ZONE } from './time';
import { dreamExcerpt } from './night';

export const NIGHT_ROLLOVER_HOUR = 6;
export const DREAM_EXCERPT_LENGTH = 120;

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

/** Date (à minuit UTC) de la soirée à laquelle `date` appartient, à l'heure de Paris. */
function eveningOf(date: Date): Date {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
  const shift = Number(p.hour) < NIGHT_ROLLOVER_HOUR ? 1 : 0;
  return new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) - shift));
}

/** Identifiant de la nuit (« 2026-12-18 » = la nuit du 18 au 19). Sert à remettre les coches à zéro. */
export function nightKeyFor(date: Date): string {
  return eveningOf(date).toISOString().slice(0, 10);
}

/** Vrai si « ce soir » est un vendredi ou un samedi (Europe/Paris, bascule à 6 h). */
export function shouldShowWeekendStep(date: Date): boolean {
  const day = eveningOf(date).getUTCDay(); // 5 = vendredi, 6 = samedi
  return day === 5 || day === 6;
}

/** Début (~120 caractères) du dernier rêve raconté, ou null s'il n'y en a aucun. */
export function lastDreamExcerpt(nights: Night[], max = DREAM_EXCERPT_LENGTH): string | null {
  const latest = [...nights]
    .filter((n) => n.dreamText?.trim())
    .sort((a, b) => Date.parse(b.sleepStart) - Date.parse(a.sleepStart))[0];
  return latest ? dreamExcerpt(latest.dreamText, max) : null;
}
