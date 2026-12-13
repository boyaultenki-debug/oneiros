/**
 * Stockage synchronisé : l'app lit et écrit TOUJOURS d'abord en local (instantané, marche hors ligne),
 * chaque écriture part dans une file d'envoi (outbox) persistée, vidée dès que le réseau le permet.
 * `sync()` pousse la file puis rapatrie l'état du serveur.
 *
 * Règles de fusion (après un envoi réussi de toute la file, le serveur fait foi) :
 *  - nuit présente sur le serveur → version serveur ;
 *  - nuit locale absente du serveur mais déjà synchronisée une fois → supprimée ailleurs → on la retire ;
 *  - nuit locale jamais synchronisée (créée avant la connexion) → on l'envoie ;
 *  - session en cours : celle du serveur (dernière écriture, quel que soit l'appareil).
 */
import type { ActiveSession, Night } from '../domain/types';
import { sortNights } from '../domain/night';
import { createLocalStorage, STORAGE_KEYS, type KeyValueStore, type OneirosStorage } from '../storage';
import { RemoteForbiddenError, type RemoteApi } from './remote';

type Op =
  | { kind: 'upsertNight'; night: Night }
  | { kind: 'deleteNight'; id: string }
  | { kind: 'session'; session: ActiveSession | null };

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'offline' | 'forbidden';
  pending: number;
  lastSyncAt?: string;
}

export interface SyncedStorage extends OneirosStorage {
  sync(): Promise<{ changed: boolean }>;
  flush(): Promise<void>;
  getStatus(): SyncStatus;
  subscribe(listener: (s: SyncStatus) => void): () => void;
  /** Efface le cache local (déconnexion). */
  reset(): void;
}

export const SYNC_KEYS = {
  outbox: 'oneiros.outbox.v1',
  syncedIds: 'oneiros.syncedIds.v1',
} as const;

const opKey = (op: Op) => (op.kind === 'session' ? 'session' : `night:${op.kind === 'upsertNight' ? op.night.id : op.id}`);

function readArray<T>(kv: KeyValueStore, key: string): T[] {
  try {
    const v = JSON.parse(kv.getItem(key) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const sameSession = (a: ActiveSession | null, b: ActiveSession | null) =>
  JSON.stringify(a ? [a.sleepStart, a.wakeEnd ?? null, a.stage ?? null] : null) ===
  JSON.stringify(b ? [b.sleepStart, b.wakeEnd ?? null, b.stage ?? null] : null);

export function createSyncedStorage(kv: KeyValueStore, remote: RemoteApi): SyncedStorage {
  const local = createLocalStorage(kv);
  const listeners = new Set<(s: SyncStatus) => void>();
  let status: SyncStatus = { state: 'idle', pending: readArray<Op>(kv, SYNC_KEYS.outbox).length };
  let inFlight: Promise<void> | null = null;
  let again = false;

  const setStatus = (patch: Partial<SyncStatus>) => {
    status = { ...status, ...patch, pending: readArray<Op>(kv, SYNC_KEYS.outbox).length };
    listeners.forEach((l) => l(status));
  };

  const outbox = () => readArray<Op>(kv, SYNC_KEYS.outbox);
  const writeOutbox = (ops: Op[]) => kv.setItem(SYNC_KEYS.outbox, JSON.stringify(ops));
  const syncedIds = () => new Set(readArray<string>(kv, SYNC_KEYS.syncedIds));
  const writeSyncedIds = (ids: Set<string>) => kv.setItem(SYNC_KEYS.syncedIds, JSON.stringify([...ids]));

  const enqueue = (op: Op) => {
    writeOutbox([...outbox().filter((o) => opKey(o) !== opKey(op)), op]);
    setStatus({});
    void flush();
  };

  async function apply(op: Op) {
    if (op.kind === 'upsertNight') {
      await remote.upsertNight(op.night);
      const ids = syncedIds();
      ids.add(op.night.id);
      writeSyncedIds(ids);
    } else if (op.kind === 'deleteNight') {
      await remote.deleteNight(op.id);
      const ids = syncedIds();
      ids.delete(op.id);
      writeSyncedIds(ids);
    } else if (op.session) {
      await remote.putSession(op.session);
    } else {
      await remote.clearSession();
    }
  }

  async function drain() {
    for (;;) {
      const [op] = outbox();
      if (!op) return;
      await apply(op);
      // retire l'op traitée, sauf si elle a été remplacée entre-temps par une plus récente
      writeOutbox(outbox().filter((o) => JSON.stringify(o) !== JSON.stringify(op)));
      setStatus({});
    }
  }

  function flush(): Promise<void> {
    if (inFlight) {
      again = true;
      return inFlight;
    }
    inFlight = (async () => {
      do {
        again = false;
        setStatus({ state: 'syncing' });
        try {
          await drain();
          setStatus({ state: 'idle' });
        } catch (e) {
          setStatus({ state: e instanceof RemoteForbiddenError ? 'forbidden' : 'offline' });
          again = false;
        }
      } while (again);
    })().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  async function sync(): Promise<{ changed: boolean }> {
    await flush();
    if (outbox().length > 0) return { changed: false }; // hors ligne : on garde le local

    const beforeNights = JSON.stringify(await local.getNights());
    const beforeSession = await local.getActiveSession();
    let remoteNights: Night[];
    let remoteSession: ActiveSession | null;
    try {
      [remoteNights, remoteSession] = await Promise.all([remote.fetchNights(), remote.fetchSession()]);
    } catch (e) {
      setStatus({ state: e instanceof RemoteForbiddenError ? 'forbidden' : 'offline' });
      return { changed: false };
    }

    const known = syncedIds();
    const remoteIds = new Set(remoteNights.map((n) => n.id));
    const toUpload = (await local.getNights()).filter((n) => !remoteIds.has(n.id) && !known.has(n.id));
    const merged = sortNights([...remoteNights, ...toUpload]);
    kv.setItem(STORAGE_KEYS.nights, JSON.stringify(merged));
    writeSyncedIds(remoteIds);
    toUpload.forEach((night) => enqueue({ kind: 'upsertNight', night }));

    if (!sameSession(beforeSession, remoteSession)) {
      if (remoteSession) await local.setActiveSession(remoteSession);
      else await local.clearActiveSession();
    }
    setStatus({ state: status.state === 'syncing' ? 'syncing' : 'idle', lastSyncAt: new Date().toISOString() });

    return {
      changed: JSON.stringify(merged) !== beforeNights || !sameSession(beforeSession, remoteSession),
    };
  }

  return {
    getNights: () => local.getNights(),
    async saveNight(night) {
      await local.saveNight(night);
      enqueue({ kind: 'upsertNight', night });
    },
    async updateNight(id, patch) {
      const night = await local.updateNight(id, patch);
      enqueue({ kind: 'upsertNight', night });
      return night;
    },
    async deleteNight(id) {
      await local.deleteNight(id);
      enqueue({ kind: 'deleteNight', id });
    },
    getActiveSession: () => local.getActiveSession(),
    async setActiveSession(session) {
      if (sameSession(await local.getActiveSession(), session)) return;
      await local.setActiveSession(session);
      enqueue({ kind: 'session', session });
    },
    async clearActiveSession() {
      if ((await local.getActiveSession()) === null) return;
      await local.clearActiveSession();
      enqueue({ kind: 'session', session: null });
    },
    getDreamDraft: () => local.getDreamDraft(),
    setDreamDraft: (t) => local.setDreamDraft(t),
    clearDreamDraft: () => local.clearDreamDraft(),
    getRitualCollapsed: () => local.getRitualCollapsed(),
    setRitualCollapsed: (c) => local.setRitualCollapsed(c),
    getRitualChecks: (k) => local.getRitualChecks(k),
    setRitualChecks: (k, ids) => local.setRitualChecks(k, ids),
    sync,
    flush,
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reset() {
      for (const k of [...Object.values(STORAGE_KEYS), ...Object.values(SYNC_KEYS)]) {
        kv.removeItem(k);
      }
      setStatus({ state: 'idle' });
    },
  };
}
