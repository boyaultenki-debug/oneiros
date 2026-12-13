import { describe, expect, it } from 'vitest';
import { durationOf, initialState, reducer, sessionToPersist, type Event, type State } from './machine';
import { buildNight } from './night';

const T0 = '2026-12-12T22:40:00Z';
const T_NORMAL = '2026-12-13T06:25:00Z'; // 7 h 45
const T_SHORT = '2026-12-12T22:40:30Z'; // 30 s
const T_LONG = '2026-12-13T17:00:00Z'; // 18 h 20

function run(events: Event[], from: State = initialState): State {
  return events.reduce(reducer, from);
}

const idle: State = { phase: 'idle' };

describe('machine : chemin nominal', () => {
  it('loading → idle quand il n’y a pas de session', () => {
    expect(run([{ type: 'RESTORE', session: null }])).toEqual(idle);
  });

  it('idle → sleeping → wake avec la durée', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }], idle);
    expect(s).toEqual({ phase: 'wake', sleepStart: T0, wakeEnd: T_NORMAL });
    expect(durationOf(s)).toBe(465);
  });

  it('wake → Non → noDream → saved → idle', () => {
    const night = buildNight({ sleepStart: T0, wakeEnd: T_NORMAL, dreamed: false, now: T_NORMAL });
    let s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }, { type: 'ANSWER_NO' }], idle);
    expect(s.phase).toBe('noDream');
    s = reducer(s, { type: 'SAVED', night });
    expect(s).toEqual({ phase: 'saved', night });
    expect(durationOf(s)).toBe(465);
    expect(reducer(s, { type: 'DISMISS' })).toEqual(idle);
  });

  it('wake → Oui → dreamForm → saved', () => {
    const night = buildNight({ sleepStart: T0, wakeEnd: T_NORMAL, dreamed: true, dreamText: 'Mer', now: T_NORMAL });
    let s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }, { type: 'ANSWER_YES' }], idle);
    expect(s.phase).toBe('dreamForm');
    s = reducer(s, { type: 'SAVED', night });
    expect(s.phase).toBe('saved');
  });

  it('dreamForm → retour à la question', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }, { type: 'ANSWER_YES' }, { type: 'BACK_TO_QUESTION' }], idle);
    expect(s.phase).toBe('wake');
  });

  it('un échec d’écriture ramène à la question', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }, { type: 'ANSWER_NO' }, { type: 'SAVE_FAILED' }], idle);
    expect(s.phase).toBe('wake');
  });
});

describe('machine : cas limites', () => {
  it('réveil < 1 min → confirmShort, puis annuler → idle', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_SHORT }], idle);
    expect(s.phase).toBe('confirmShort');
    expect(reducer(s, { type: 'CANCEL_SESSION' })).toEqual(idle);
  });

  it('réveil < 1 min → reprendre le sommeil garde l’heure de coucher d’origine', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_SHORT }, { type: 'RESUME_SLEEP' }], idle);
    expect(s).toEqual({ phase: 'sleeping', sleepStart: T0 });
  });

  it('session > 16 h → confirmLong, puis confirmer → wake', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_LONG }], idle);
    expect(s.phase).toBe('confirmLong');
    const w = reducer(s, { type: 'CONFIRM_LONG' });
    expect(w).toEqual({ phase: 'wake', sleepStart: T0, wakeEnd: T_LONG });
    expect(durationOf(w)).toBe(18 * 60 + 20);
  });

  it('session > 16 h → annuler → idle', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_LONG }, { type: 'CANCEL_SESSION' }], idle);
    expect(s).toEqual(idle);
  });

  it('ignore les événements hors contexte (même référence)', () => {
    const sleeping: State = { phase: 'sleeping', sleepStart: T0 };
    const cases: [State, Event][] = [
      [idle, { type: 'WAKE', at: T_NORMAL }],
      [idle, { type: 'ANSWER_NO' }],
      [sleeping, { type: 'SLEEP', at: T_NORMAL }],
      [sleeping, { type: 'DISMISS' }],
      [sleeping, { type: 'CANCEL_SESSION' }],
      [idle, { type: 'RESTORE', session: { sleepStart: T0 } }],
    ];
    for (const [state, event] of cases) expect(reducer(state, event)).toBe(state);
  });

  it('un double clic sur « Je me réveille » ne change pas l’heure de réveil', () => {
    const s = run([{ type: 'SLEEP', at: T0 }, { type: 'WAKE', at: T_NORMAL }, { type: 'WAKE', at: T_LONG }], idle);
    expect(s).toEqual({ phase: 'wake', sleepStart: T0, wakeEnd: T_NORMAL });
  });
});

describe('machine : reprise après rechargement', () => {
  it('restaure un sommeil en cours', () => {
    expect(run([{ type: 'RESTORE', session: { sleepStart: T0 } }])).toEqual({ phase: 'sleeping', sleepStart: T0 });
  });

  it('restaure le formulaire de rêve', () => {
    const s = run([{ type: 'RESTORE', session: { sleepStart: T0, wakeEnd: T_NORMAL, stage: 'dreamForm' } }]);
    expect(s).toEqual({ phase: 'dreamForm', sleepStart: T0, wakeEnd: T_NORMAL });
  });

  it('restaure la question par défaut', () => {
    const s = run([{ type: 'RESTORE', session: { sleepStart: T0, wakeEnd: T_NORMAL } }]);
    expect(s.phase).toBe('wake');
  });

  it('sessionToPersist fait l’aller-retour pour chaque phase reprenable', () => {
    const states: State[] = [
      { phase: 'sleeping', sleepStart: T0 },
      { phase: 'wake', sleepStart: T0, wakeEnd: T_NORMAL },
      { phase: 'dreamForm', sleepStart: T0, wakeEnd: T_NORMAL },
      { phase: 'confirmShort', sleepStart: T0, wakeEnd: T_SHORT },
      { phase: 'confirmLong', sleepStart: T0, wakeEnd: T_LONG },
    ];
    for (const s of states) {
      expect(reducer(initialState, { type: 'RESTORE', session: sessionToPersist(s)! })).toEqual(s);
    }
  });

  it('noDream se persiste comme la question (on repose la question au rechargement)', () => {
    expect(sessionToPersist({ phase: 'noDream', sleepStart: T0, wakeEnd: T_NORMAL })).toEqual({
      sleepStart: T0,
      wakeEnd: T_NORMAL,
      stage: 'wake',
    });
  });

  it('loading ne touche à rien, idle et saved effacent la session', () => {
    expect(sessionToPersist(initialState)).toBeUndefined();
    expect(sessionToPersist(idle)).toBeNull();
  });
});

describe('machine : synchronisation entre appareils', () => {
  const sleeping: State = { phase: 'sleeping', sleepStart: T0 };

  it('idle adopte un sommeil démarré sur un autre appareil', () => {
    expect(reducer(idle, { type: 'EXTERNAL_SESSION', session: { sleepStart: T0 } })).toEqual(sleeping);
  });

  it('sleeping revient à idle si la nuit a été terminée ailleurs', () => {
    expect(reducer(sleeping, { type: 'EXTERNAL_SESSION', session: null })).toEqual(idle);
  });

  it('sleeping passe à la question si le réveil a été fait ailleurs', () => {
    const s = reducer(sleeping, { type: 'EXTERNAL_SESSION', session: { sleepStart: T0, wakeEnd: T_NORMAL, stage: 'wake' } });
    expect(s).toEqual({ phase: 'wake', sleepStart: T0, wakeEnd: T_NORMAL });
  });

  it('une session identique ne change rien (même référence)', () => {
    expect(reducer(sleeping, { type: 'EXTERNAL_SESSION', session: { sleepStart: T0 } })).toBe(sleeping);
    const wake: State = { phase: 'wake', sleepStart: T0, wakeEnd: T_NORMAL };
    expect(reducer(wake, { type: 'EXTERNAL_SESSION', session: { sleepStart: T0, wakeEnd: T_NORMAL } })).toBe(wake);
  });

  it('ne touche jamais au formulaire de rêve ni à la confirmation', () => {
    const form: State = { phase: 'dreamForm', sleepStart: T0, wakeEnd: T_NORMAL };
    expect(reducer(form, { type: 'EXTERNAL_SESSION', session: null })).toBe(form);
    const night = buildNight({ sleepStart: T0, wakeEnd: T_NORMAL, dreamed: false, now: T_NORMAL });
    const saved: State = { phase: 'saved', night };
    expect(reducer(saved, { type: 'EXTERNAL_SESSION', session: { sleepStart: T_NORMAL } })).toBe(saved);
  });
});
