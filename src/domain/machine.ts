/**
 * Machine d'états du flux nocturne. Pure : aucun effet de bord, aucune lecture d'horloge
 * (l'heure arrive dans les événements). Les effets (stockage) vivent dans useOneiros.
 *
 *   loading ─RESTORE─▶ idle | sleeping | wake | dreamForm | confirm*
 *   idle ─SLEEP─▶ sleeping ─WAKE─▶ wake            (session normale)
 *                          └WAKE─▶ confirmShort    (< 1 min : annuler ?)
 *                          └WAKE─▶ confirmLong     (> 16 h : confirmer ?)
 *   wake ─ANSWER_NO─▶ noDream ─SAVED─▶ saved ─DISMISS─▶ idle
 *   wake ─ANSWER_YES─▶ dreamForm ─SAVED─▶ saved
 *
 *   EXTERNAL_SESSION : la session a changé sur un autre appareil (synchronisation).
 *   Appliquée seulement aux écrans « sans saisie » (idle, sleeping, wake, confirm*).
 */
import type { ActiveSession, Night } from './types';
import { checkSession, durationMinutes } from './time';

interface Span {
  sleepStart: string;
  wakeEnd: string;
}

export type State =
  | { phase: 'loading' }
  | { phase: 'idle' }
  | { phase: 'sleeping'; sleepStart: string }
  | ({ phase: 'confirmShort' } & Span)
  | ({ phase: 'confirmLong' } & Span)
  | ({ phase: 'wake' } & Span)
  | ({ phase: 'noDream' } & Span)
  | ({ phase: 'dreamForm' } & Span)
  | { phase: 'saved'; night: Night };

export type Phase = State['phase'];

export type Event =
  | { type: 'RESTORE'; session: ActiveSession | null }
  | { type: 'EXTERNAL_SESSION'; session: ActiveSession | null }
  | { type: 'SLEEP'; at: string }
  | { type: 'WAKE'; at: string }
  | { type: 'RESUME_SLEEP' }
  | { type: 'CONFIRM_LONG' }
  | { type: 'CANCEL_SESSION' }
  | { type: 'ANSWER_NO' }
  | { type: 'ANSWER_YES' }
  | { type: 'BACK_TO_QUESTION' }
  | { type: 'SAVED'; night: Night }
  | { type: 'SAVE_FAILED' }
  | { type: 'DISMISS' };

export const initialState: State = { phase: 'loading' };

function restore(session: ActiveSession | null): State {
  if (!session) return { phase: 'idle' };
  const { sleepStart, wakeEnd, stage } = session;
  if (!wakeEnd) return { phase: 'sleeping', sleepStart };
  switch (stage) {
    case 'dreamForm':
    case 'confirmShort':
    case 'confirmLong':
      return { phase: stage, sleepStart, wakeEnd };
    default:
      return { phase: 'wake', sleepStart, wakeEnd };
  }
}

/** Même forme que sessionToPersist (clés absentes plutôt qu'undefined) pour comparer. */
function normalize(s: ActiveSession): ActiveSession {
  const out: ActiveSession = { sleepStart: s.sleepStart };
  if (s.wakeEnd) {
    out.wakeEnd = s.wakeEnd;
    out.stage = s.stage ?? 'wake';
  }
  return out;
}

/** Toute transition non prévue renvoie l'état inchangé (même référence). */
export function reducer(state: State, event: Event): State {
  switch (event.type) {
    case 'RESTORE':
      return state.phase === 'loading' ? restore(event.session) : state;

    case 'EXTERNAL_SESSION': {
      const adoptable = ['idle', 'sleeping', 'wake', 'confirmShort', 'confirmLong'];
      if (!adoptable.includes(state.phase)) return state;
      const mine = sessionToPersist(state) ?? null;
      if (JSON.stringify(mine) === JSON.stringify(event.session ? normalize(event.session) : null)) return state;
      return restore(event.session);
    }

    case 'SLEEP':
      return state.phase === 'idle' ? { phase: 'sleeping', sleepStart: event.at } : state;

    case 'WAKE': {
      if (state.phase !== 'sleeping') return state;
      const span = { sleepStart: state.sleepStart, wakeEnd: event.at };
      const check = checkSession(span.sleepStart, span.wakeEnd);
      if (check === 'tooShort') return { phase: 'confirmShort', ...span };
      if (check === 'tooLong') return { phase: 'confirmLong', ...span };
      return { phase: 'wake', ...span };
    }

    case 'RESUME_SLEEP':
      return state.phase === 'confirmShort' ? { phase: 'sleeping', sleepStart: state.sleepStart } : state;

    case 'CONFIRM_LONG':
      return state.phase === 'confirmLong'
        ? { phase: 'wake', sleepStart: state.sleepStart, wakeEnd: state.wakeEnd }
        : state;

    case 'CANCEL_SESSION':
      return state.phase === 'confirmShort' || state.phase === 'confirmLong' ? { phase: 'idle' } : state;

    case 'ANSWER_NO':
      return state.phase === 'wake'
        ? { phase: 'noDream', sleepStart: state.sleepStart, wakeEnd: state.wakeEnd }
        : state;

    case 'ANSWER_YES':
      return state.phase === 'wake'
        ? { phase: 'dreamForm', sleepStart: state.sleepStart, wakeEnd: state.wakeEnd }
        : state;

    case 'BACK_TO_QUESTION':
      return state.phase === 'dreamForm'
        ? { phase: 'wake', sleepStart: state.sleepStart, wakeEnd: state.wakeEnd }
        : state;

    case 'SAVED':
      return state.phase === 'noDream' || state.phase === 'dreamForm'
        ? { phase: 'saved', night: event.night }
        : state;

    case 'SAVE_FAILED':
      return state.phase === 'noDream'
        ? { phase: 'wake', sleepStart: state.sleepStart, wakeEnd: state.wakeEnd }
        : state;

    case 'DISMISS':
      return state.phase === 'saved' ? { phase: 'idle' } : state;
  }
}

/** Durée affichée pour l'état courant, ou null s'il n'y en a pas encore. */
export function durationOf(state: State): number | null {
  if (state.phase === 'saved') return state.night.durationMinutes;
  if ('wakeEnd' in state) return durationMinutes(state.sleepStart, state.wakeEnd);
  return null;
}

/**
 * Ce qu'il faut persister pour pouvoir reprendre après un rechargement.
 * `undefined` = ne rien toucher (chargement en cours) ; `null` = plus de session active.
 */
export function sessionToPersist(state: State): ActiveSession | null | undefined {
  switch (state.phase) {
    case 'loading':
      return undefined;
    case 'idle':
    case 'saved':
      return null;
    case 'sleeping':
      return { sleepStart: state.sleepStart };
    case 'noDream':
      // Si on recharge pendant l'écriture, on revient à la question.
      return { sleepStart: state.sleepStart, wakeEnd: state.wakeEnd, stage: 'wake' };
    default:
      return { sleepStart: state.sleepStart, wakeEnd: state.wakeEnd, stage: state.phase };
  }
}
