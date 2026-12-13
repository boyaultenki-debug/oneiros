/**
 * Couche de stockage. Les écrans ne parlent qu'à l'interface `OneirosStorage`.
 * Deux implémentations :
 *  - `createLocalStorage` : tout dans le navigateur (mode hors ligne / sans compte) ;
 *  - `createSyncedStorage` (cloud/syncedStorage.ts) : cache local + file d'envoi vers Supabase.
 * Le choix se fait dans main.tsx ; les écrans ne changent jamais.
 */
import type { ActiveSession, Night } from './domain/types';
import { isNight, normalizeDreamText, sortNights } from './domain/night';

export type NightPatch = Partial<Pick<Night, 'dreamed' | 'dreamText'>>;

export interface OneirosStorage {
  /** Nuits triées de la plus récente à la plus ancienne. */
  getNights(): Promise<Night[]>;
  /** Insère ou remplace (même id) une nuit. */
  saveNight(night: Night): Promise<void>;
  updateNight(id: string, patch: NightPatch): Promise<Night>;
  deleteNight(id: string): Promise<void>;
  getActiveSession(): Promise<ActiveSession | null>;
  setActiveSession(session: ActiveSession): Promise<void>;
  clearActiveSession(): Promise<void>;
  /** Brouillon du rêve en cours de saisie (reste local même avec un backend). */
  getDreamDraft(): Promise<string>;
  setDreamDraft(text: string): Promise<void>;
  clearDreamDraft(): Promise<void>;
  /** Rituel du soir (préférences locales à l'appareil, jamais synchronisées). */
  getRitualCollapsed(): Promise<boolean>;
  setRitualCollapsed(collapsed: boolean): Promise<void>;
  /** Étapes cochées pour la nuit `nightKey` ; une autre nuit renvoie [] (remise à zéro). */
  getRitualChecks(nightKey: string): Promise<string[]>;
  setRitualChecks(nightKey: string, stepIds: string[]): Promise<void>;
  /** Optionnel : rapatrie les changements distants. `changed` = il faut relire nuits et session. */
  sync?(): Promise<{ changed: boolean }>;
}

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const STORAGE_KEYS = {
  nights: 'oneiros.nights.v1',
  activeSession: 'oneiros.activeSession.v1',
  dreamDraft: 'oneiros.dreamDraft.v1',
  ritualCollapsed: 'oneiros.ritual.collapsed.v1',
  ritualChecks: 'oneiros.ritual.checks.v1',
} as const;

function readJson(store: KeyValueStore, key: string): unknown {
  const raw = store.getItem(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isActiveSession(v: unknown): v is ActiveSession {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.sleepStart === 'string' &&
    !Number.isNaN(Date.parse(s.sleepStart)) &&
    (s.wakeEnd === undefined || typeof s.wakeEnd === 'string')
  );
}

export function createLocalStorage(store: KeyValueStore): OneirosStorage {
  const readNights = (): Night[] => {
    const data = readJson(store, STORAGE_KEYS.nights);
    return Array.isArray(data) ? data.filter(isNight) : [];
  };
  const writeNights = (nights: Night[]) =>
    store.setItem(STORAGE_KEYS.nights, JSON.stringify(sortNights(nights)));

  return {
    async getNights() {
      return sortNights(readNights());
    },
    async saveNight(night) {
      writeNights([...readNights().filter((n) => n.id !== night.id), night]);
    },
    async updateNight(id, patch) {
      const nights = readNights();
      const current = nights.find((n) => n.id === id);
      if (!current) throw new Error(`Nuit introuvable : ${id}`);
      const next: Night = { ...current, ...patch };
      const text = normalizeDreamText(next.dreamText);
      if (text) next.dreamText = text;
      else delete next.dreamText;
      writeNights(nights.map((n) => (n.id === id ? next : n)));
      return next;
    },
    async deleteNight(id) {
      writeNights(readNights().filter((n) => n.id !== id));
    },
    async getActiveSession() {
      const data = readJson(store, STORAGE_KEYS.activeSession);
      return isActiveSession(data) ? data : null;
    },
    async setActiveSession(session) {
      store.setItem(STORAGE_KEYS.activeSession, JSON.stringify(session));
    },
    async clearActiveSession() {
      store.removeItem(STORAGE_KEYS.activeSession);
    },
    async getDreamDraft() {
      return store.getItem(STORAGE_KEYS.dreamDraft) ?? '';
    },
    async setDreamDraft(text) {
      if (text) store.setItem(STORAGE_KEYS.dreamDraft, text);
      else store.removeItem(STORAGE_KEYS.dreamDraft);
    },
    async clearDreamDraft() {
      store.removeItem(STORAGE_KEYS.dreamDraft);
    },
    async getRitualCollapsed() {
      return store.getItem(STORAGE_KEYS.ritualCollapsed) === 'true';
    },
    async setRitualCollapsed(collapsed) {
      store.setItem(STORAGE_KEYS.ritualCollapsed, String(collapsed));
    },
    async getRitualChecks(nightKey) {
      const data = readJson(store, STORAGE_KEYS.ritualChecks) as { night?: unknown; checked?: unknown } | null;
      if (!data || data.night !== nightKey || !Array.isArray(data.checked)) return [];
      return data.checked.filter((id): id is string => typeof id === 'string');
    },
    async setRitualChecks(nightKey, stepIds) {
      store.setItem(STORAGE_KEYS.ritualChecks, JSON.stringify({ night: nightKey, checked: stepIds }));
    },
  };
}

/** Magasin en mémoire : tests, ou navigateur où localStorage est bloqué. */
export function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
  };
}

/** localStorage du navigateur, ou mémoire s'il est indisponible (navigation privée stricte, tests). */
export function browserStore(): KeyValueStore {
  if (typeof window === 'undefined') return createMemoryStore();
  try {
    const ls = window.localStorage;
    ls.setItem('oneiros.probe', '1');
    ls.removeItem('oneiros.probe');
    return ls;
  } catch {
    return createMemoryStore();
  }
}
