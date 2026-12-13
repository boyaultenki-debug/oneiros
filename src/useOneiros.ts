/**
 * Pont entre la machine d'états (pure) et le stockage (effets).
 * Les écrans n'appellent que les actions renvoyées ici.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { initialState, reducer, sessionToPersist, type State } from './domain/machine';
import { buildNight, sortNights } from './domain/night';
import type { Night } from './domain/types';
import { storage as defaultStorage, type NightPatch, type OneirosStorage } from './storage';

const nowISO = () => new Date().toISOString();

export function useOneiros(store: OneirosStorage = defaultStorage) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [nights, setNights] = useState<Night[]>([]);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef<State>(state);
  stateRef.current = state;

  // 1. Chargement initial : nuits + éventuelle session en cours.
  useEffect(() => {
    let alive = true;
    Promise.all([store.getActiveSession(), store.getNights()])
      .then(([session, list]) => {
        if (!alive) return;
        setNights(list);
        dispatch({ type: 'RESTORE', session });
      })
      .catch(() => {
        if (!alive) return;
        setError('Impossible de lire les données enregistrées.');
        dispatch({ type: 'RESTORE', session: null });
      });
    return () => {
      alive = false;
    };
  }, [store]);

  // 2. La session active suit l'état : elle survit au rechargement et à la fermeture de l'onglet.
  useEffect(() => {
    const session = sessionToPersist(state);
    if (session === undefined) return;
    (session ? store.setActiveSession(session) : store.clearActiveSession()).catch(() =>
      setError("La session n'a pas pu être sauvegardée sur cet appareil."),
    );
  }, [state, store]);

  const persistNight = useCallback(
    async (span: { sleepStart: string; wakeEnd: string }, dreamed: boolean, dreamText?: string) => {
      const night = buildNight({ ...span, dreamed, dreamText, now: nowISO() });
      try {
        await store.saveNight(night);
        if (dreamed) await store.clearDreamDraft();
        setNights((prev) => sortNights([...prev.filter((n) => n.id !== night.id), night]));
        setError(null);
        dispatch({ type: 'SAVED', night });
      } catch {
        setError("La nuit n'a pas pu être enregistrée. Réessaie.");
        dispatch({ type: 'SAVE_FAILED' });
      }
    },
    [store],
  );

  const actions = useMemo(
    () => ({
      sleep: () => dispatch({ type: 'SLEEP', at: nowISO() }),
      wake: () => dispatch({ type: 'WAKE', at: nowISO() }),
      resumeSleep: () => dispatch({ type: 'RESUME_SLEEP' }),
      confirmLong: () => dispatch({ type: 'CONFIRM_LONG' }),
      cancelSession: () => {
        dispatch({ type: 'CANCEL_SESSION' });
        void store.clearDreamDraft();
      },
      answerYes: () => dispatch({ type: 'ANSWER_YES' }),
      answerNo: () => {
        const s = stateRef.current;
        if (s.phase !== 'wake') return;
        dispatch({ type: 'ANSWER_NO' });
        void persistNight({ sleepStart: s.sleepStart, wakeEnd: s.wakeEnd }, false);
      },
      backToQuestion: () => dispatch({ type: 'BACK_TO_QUESTION' }),
      submitDream: async (text: string) => {
        const s = stateRef.current;
        if (s.phase !== 'dreamForm') return;
        await persistNight({ sleepStart: s.sleepStart, wakeEnd: s.wakeEnd }, true, text);
      },
      dismiss: () => dispatch({ type: 'DISMISS' }),
      loadDraft: () => store.getDreamDraft(),
      saveDraft: (text: string) => store.setDreamDraft(text),
    }),
    [persistNight, store],
  );

  const nightActions = useMemo(
    () => ({
      refresh: async () => setNights(await store.getNights()),
      update: async (id: string, patch: NightPatch) => {
        const updated = await store.updateNight(id, patch);
        setNights((prev) => prev.map((n) => (n.id === id ? updated : n)));
        return updated;
      },
      remove: async (id: string) => {
        await store.deleteNight(id);
        setNights((prev) => prev.filter((n) => n.id !== id));
      },
    }),
    [store],
  );

  return { state, nights, error, clearError: () => setError(null), actions, nightActions };
}

export type OneirosActions = ReturnType<typeof useOneiros>['actions'];
