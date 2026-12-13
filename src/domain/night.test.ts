import { describe, expect, it } from 'vitest';
import { buildExport, buildNight, dreamExcerpt, isNight, nightIdFor, sortNights } from './night';

const base = { sleepStart: '2026-12-12T22:15:00Z', wakeEnd: '2026-12-13T06:00:00Z', now: '2026-12-13T06:01:00Z' };

describe('buildNight', () => {
  it('calcule la durée depuis les timestamps', () => {
    const n = buildNight({ ...base, dreamed: false });
    expect(n.durationMinutes).toBe(465);
    expect(n.dreamed).toBe(false);
    expect(n).not.toHaveProperty('dreamText');
    expect(n.createdAt).toBe(base.now);
    expect(isNight(n)).toBe(true);
  });

  it('garde le texte du rêve, nettoyé', () => {
    const n = buildNight({ ...base, dreamed: true, dreamText: '  Une forêt de verre.  ' });
    expect(n.dreamText).toBe('Une forêt de verre.');
  });

  it("ignore le texte si l'on n'a pas rêvé, et un texte vide", () => {
    expect(buildNight({ ...base, dreamed: false, dreamText: 'x' })).not.toHaveProperty('dreamText');
    expect(buildNight({ ...base, dreamed: true, dreamText: '   ' })).not.toHaveProperty('dreamText');
  });

  it('a un id déterministe (pas de doublon si on enregistre deux fois)', () => {
    expect(buildNight({ ...base, dreamed: false }).id).toBe(nightIdFor(base.sleepStart));
  });
});

describe('dreamExcerpt', () => {
  it('ne coupe pas un texte court', () => {
    expect(dreamExcerpt('Court.')).toBe('Court.');
  });
  it('coupe sur un mot et ajoute une ellipse', () => {
    const t = 'Je marchais dans une ville faite de lumière et chaque fenêtre chantait une note différente du même accord.';
    const e = dreamExcerpt(t, 40);
    expect(e.endsWith('…')).toBe(true);
    expect(e.length).toBeLessThanOrEqual(41);
    expect(t.startsWith(e.slice(0, -1))).toBe(true);
  });
});

describe('sortNights / buildExport', () => {
  it('trie de la plus récente à la plus ancienne', () => {
    const a = buildNight({ ...base, dreamed: false });
    const b = buildNight({ sleepStart: '2026-12-13T22:00:00Z', wakeEnd: '2026-12-14T06:00:00Z', now: base.now, dreamed: false });
    expect(sortNights([a, b]).map((n) => n.id)).toEqual([b.id, a.id]);
    const exp = buildExport([a, b], '2026-12-14T08:00:00Z');
    expect(exp.app).toBe('oneiros');
    expect(exp.nights[0].id).toBe(b.id);
  });
});
