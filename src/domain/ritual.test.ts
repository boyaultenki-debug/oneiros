import { describe, expect, it } from 'vitest';
import { lastDreamExcerpt, nightKeyFor, shouldShowWeekendStep } from './ritual';
import { buildNight } from './night';

// Décembre 2026 : Paris = UTC+1. Ven. 18, sam. 19, dim. 20, lun. 21. Jeu. 17.
const at = (iso: string) => new Date(iso);

describe('shouldShowWeekendStep (Europe/Paris)', () => {
  it('vendredi et samedi soir → oui', () => {
    expect(shouldShowWeekendStep(at('2026-12-18T21:00:00Z'))).toBe(true); // ven. 22:00
    expect(shouldShowWeekendStep(at('2026-12-19T21:00:00Z'))).toBe(true); // sam. 22:00
  });

  it('les autres soirs → non', () => {
    expect(shouldShowWeekendStep(at('2026-12-17T21:00:00Z'))).toBe(false); // jeu. 22:00
    expect(shouldShowWeekendStep(at('2026-12-20T21:00:00Z'))).toBe(false); // dim. 22:00
    expect(shouldShowWeekendStep(at('2026-12-21T21:00:00Z'))).toBe(false); // lun. 22:00
  });

  it('autour de minuit : vendredi 23:59 → oui, et 0 h 30 samedi reste la nuit de vendredi', () => {
    expect(shouldShowWeekendStep(at('2026-12-18T22:59:00Z'))).toBe(true); // ven. 23:59
    expect(shouldShowWeekendStep(at('2026-12-18T23:30:00Z'))).toBe(true); // sam. 00:30
  });

  it('jeudi 23:59 → non, et 0 h 30 vendredi est encore la nuit de jeudi', () => {
    expect(shouldShowWeekendStep(at('2026-12-17T22:59:00Z'))).toBe(false); // jeu. 23:59
    expect(shouldShowWeekendStep(at('2026-12-17T23:30:00Z'))).toBe(false); // ven. 00:30
  });

  it('0 h 30 dimanche = nuit de samedi → oui ; 0 h 30 lundi = nuit de dimanche → non', () => {
    expect(shouldShowWeekendStep(at('2026-12-19T23:30:00Z'))).toBe(true);
    expect(shouldShowWeekendStep(at('2026-12-20T23:30:00Z'))).toBe(false);
  });

  it('la soirée bascule à 6 h du matin', () => {
    expect(shouldShowWeekendStep(at('2026-12-20T04:59:00Z'))).toBe(true); // dim. 05:59 → nuit de samedi
    expect(shouldShowWeekendStep(at('2026-12-20T05:00:00Z'))).toBe(false); // dim. 06:00 → dimanche
  });

  it('suit le fuseau de Paris, pas l’UTC (heure d’été)', () => {
    // 2026-07-17 = vendredi. 22:30Z = samedi 00:30 à Paris (UTC+2), encore la nuit de vendredi.
    expect(shouldShowWeekendStep(at('2026-07-17T22:30:00Z'))).toBe(true);
    // Jeudi 16 juillet 22:30Z = vendredi 00:30 à Paris → nuit de jeudi
    expect(shouldShowWeekendStep(at('2026-07-16T22:30:00Z'))).toBe(false);
  });
});

describe('nightKeyFor', () => {
  it('la même nuit garde la même clé de 22 h à 5 h 59', () => {
    expect(nightKeyFor(at('2026-12-18T21:00:00Z'))).toBe('2026-12-18');
    expect(nightKeyFor(at('2026-12-19T01:00:00Z'))).toBe('2026-12-18');
    expect(nightKeyFor(at('2026-12-19T04:59:00Z'))).toBe('2026-12-18');
  });

  it('une nouvelle nuit commence à 6 h (les coches repartent à zéro)', () => {
    expect(nightKeyFor(at('2026-12-19T05:00:00Z'))).toBe('2026-12-19');
  });

  it('passe correctement les fins de mois et d’année', () => {
    expect(nightKeyFor(at('2027-01-01T01:00:00Z'))).toBe('2026-12-31');
    expect(nightKeyFor(at('2026-03-01T02:00:00Z'))).toBe('2026-02-28');
  });
});

describe('lastDreamExcerpt', () => {
  const now = '2026-12-19T07:00:00Z';
  const longDream =
    'Je marchais dans une bibliothèque sans plafond, les livres flottaient au-dessus de moi et chaque page tournée changeait la couleur du ciel, jusqu’au moment où…';

  it('renvoie null sans rêve raconté', () => {
    expect(lastDreamExcerpt([])).toBeNull();
    expect(lastDreamExcerpt([buildNight({ sleepStart: '2026-12-18T22:00:00Z', wakeEnd: now, dreamed: false, now })])).toBeNull();
  });

  it('prend le rêve le plus récent et le coupe vers 120 caractères', () => {
    const old = buildNight({ sleepStart: '2026-12-16T22:00:00Z', wakeEnd: '2026-12-17T06:00:00Z', dreamed: true, dreamText: 'Ancien rêve', now });
    const recent = buildNight({ sleepStart: '2026-12-17T22:00:00Z', wakeEnd: '2026-12-18T06:00:00Z', dreamed: true, dreamText: longDream, now });
    const empty = buildNight({ sleepStart: '2026-12-18T22:00:00Z', wakeEnd: now, dreamed: false, now });
    const ex = lastDreamExcerpt([old, empty, recent])!;
    expect(longDream.startsWith(ex.slice(0, -1))).toBe(true);
    expect(ex.endsWith('…')).toBe(true);
    expect(ex.length).toBeLessThanOrEqual(121);
  });
});
