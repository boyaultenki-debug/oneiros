import { describe, expect, it } from 'vitest';
import {
  checkSession,
  durationMinutes,
  formatClock,
  formatDuration,
  formatDurationLong,
  formatNightDay,
  isoDay,
} from './time';

describe('durationMinutes', () => {
  it('calcule une nuit classique', () => {
    expect(durationMinutes('2026-12-12T22:15:00.000Z', '2026-12-13T06:00:00.000Z')).toBe(465);
  });

  it('gère une nuit à cheval sur minuit (heure de Paris)', () => {
    // 23:40 → 07:25 à Paris, en hiver (UTC+1)
    expect(durationMinutes('2026-12-12T22:40:00Z', '2026-12-13T06:25:00Z')).toBe(7 * 60 + 45);
  });

  it("passage à l'heure d'été : 23:00 → 07:00 à Paris ne fait que 7 h", () => {
    expect(durationMinutes('2026-03-28T22:00:00Z', '2026-03-29T05:00:00Z')).toBe(7 * 60);
  });

  it("passage à l'heure d'hiver : 23:00 → 07:00 à Paris fait 9 h", () => {
    expect(durationMinutes('2026-10-24T21:00:00Z', '2026-10-25T06:00:00Z')).toBe(9 * 60);
  });

  it('arrondit à la minute la plus proche', () => {
    expect(durationMinutes('2026-12-13T00:00:00Z', '2026-12-13T00:10:29Z')).toBe(10);
    expect(durationMinutes('2026-12-13T00:00:00Z', '2026-12-13T00:10:30Z')).toBe(11);
  });

  it("n'est jamais négative", () => {
    expect(durationMinutes('2026-12-13T08:00:00Z', '2026-12-13T07:00:00Z')).toBe(0);
  });

  it('accepte les décalages horaires explicites', () => {
    expect(durationMinutes('2026-12-12T23:30:00+01:00', '2026-12-13T07:15:00+01:00')).toBe(465);
  });

  it('refuse une date invalide', () => {
    expect(() => durationMinutes('pas une date', '2026-12-13T07:00:00Z')).toThrow();
  });
});

describe('checkSession', () => {
  const start = '2026-12-12T22:00:00Z';
  it('< 1 minute → tooShort', () => {
    expect(checkSession(start, '2026-12-12T22:00:59Z')).toBe('tooShort');
  });
  it('exactement 1 minute → ok', () => {
    expect(checkSession(start, '2026-12-12T22:01:00Z')).toBe('ok');
  });
  it('horloge revenue en arrière → tooShort', () => {
    expect(checkSession(start, '2026-12-12T21:00:00Z')).toBe('tooShort');
  });
  it('exactement 16 h → ok', () => {
    expect(checkSession(start, '2026-12-13T14:00:00Z')).toBe('ok');
  });
  it('plus de 16 h → tooLong', () => {
    expect(checkSession(start, '2026-12-13T14:00:01Z')).toBe('tooLong');
  });
});

describe('formatDuration', () => {
  it('formate heures et minutes', () => {
    expect(formatDuration(465)).toBe('7 h 45');
    expect(formatDuration(480)).toBe('8 h 00');
    expect(formatDuration(61)).toBe('1 h 01');
  });
  it('formate les durées sous une heure', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(0)).toBe('0 min');
  });
  it('version longue pour lecteurs d’écran', () => {
    expect(formatDurationLong(465)).toBe('7 heures 45 minutes');
    expect(formatDurationLong(60)).toBe('1 heure');
    expect(formatDurationLong(1)).toBe('1 minute');
  });
});

describe('formatage Europe/Paris', () => {
  it("affiche l'heure de Paris, quelle que soit la machine", () => {
    expect(formatClock('2026-12-12T22:40:00Z')).toBe('23:40');
    expect(formatClock('2026-07-12T22:40:00Z')).toBe('00:40');
  });
  it('libelle la nuit par le jour du réveil', () => {
    expect(formatNightDay('2026-12-13T06:25:00Z', '2026-12-13T10:00:00Z')).toBe('dimanche 13 décembre');
    expect(formatNightDay('2025-12-13T06:25:00Z', '2026-12-13T10:00:00Z')).toBe('samedi 13 décembre 2025');
  });
  it('isoDay suit le jour de Paris', () => {
    expect(isoDay('2026-12-12T23:30:00Z')).toBe('2026-12-13');
  });
});
