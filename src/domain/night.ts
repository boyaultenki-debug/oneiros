import type { Night } from './types';
import { durationMinutes } from './time';

/** Identifiant déterministe : enregistrer deux fois la même session écrase au lieu de dupliquer. */
export function nightIdFor(sleepStartISO: string): string {
  return `night-${Date.parse(sleepStartISO).toString(36)}`;
}

export function normalizeDreamText(text: string | undefined): string | undefined {
  const t = text?.trim();
  return t ? t : undefined;
}

export function buildNight(input: {
  sleepStart: string;
  wakeEnd: string;
  dreamed: boolean;
  dreamText?: string;
  now: string;
}): Night {
  const dreamText = input.dreamed ? normalizeDreamText(input.dreamText) : undefined;
  return {
    id: nightIdFor(input.sleepStart),
    sleepStart: input.sleepStart,
    wakeEnd: input.wakeEnd,
    durationMinutes: durationMinutes(input.sleepStart, input.wakeEnd),
    dreamed: input.dreamed,
    ...(dreamText ? { dreamText } : {}),
    createdAt: input.now,
  };
}

/** Début du rêve pour la liste, coupé proprement sur un mot. */
export function dreamExcerpt(text: string | undefined, max = 90): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Plus récente en premier. */
export function sortNights(nights: Night[]): Night[] {
  return [...nights].sort((a, b) => Date.parse(b.sleepStart) - Date.parse(a.sleepStart));
}

export function isNight(value: unknown): value is Night {
  if (!value || typeof value !== 'object') return false;
  const n = value as Record<string, unknown>;
  return (
    typeof n.id === 'string' &&
    typeof n.sleepStart === 'string' &&
    typeof n.wakeEnd === 'string' &&
    typeof n.durationMinutes === 'number' &&
    typeof n.dreamed === 'boolean' &&
    typeof n.createdAt === 'string' &&
    (n.dreamText === undefined || typeof n.dreamText === 'string')
  );
}

export interface NightsExport {
  app: 'oneiros';
  version: 1;
  exportedAt: string;
  timeZone: string;
  nights: Night[];
}

export function buildExport(nights: Night[], now: string): NightsExport {
  return { app: 'oneiros', version: 1, exportedAt: now, timeZone: 'Europe/Paris', nights: sortNights(nights) };
}
