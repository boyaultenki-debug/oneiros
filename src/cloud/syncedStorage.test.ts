import { beforeEach, describe, expect, it } from 'vitest';
import type { ActiveSession, Night } from '../domain/types';
import { buildNight } from '../domain/night';
import { createLocalStorage, createMemoryStore, type KeyValueStore } from '../storage';
import { RemoteForbiddenError, type RemoteApi } from './remote';
import { createSyncedStorage, type SyncedStorage } from './syncedStorage';

const now = '2026-12-13T06:00:00Z';
const night = (start: string, end: string, dreamText?: string) =>
  buildNight({ sleepStart: start, wakeEnd: end, dreamed: !!dreamText, dreamText, now });
const n1 = night('2026-12-11T22:00:00Z', '2026-12-12T06:00:00Z');
const n2 = night('2026-12-12T22:00:00Z', '2026-12-13T06:00:00Z', 'Un phare');

/** Faux serveur partagé entre « appareils », avec un interrupteur réseau. */
function fakeServer() {
  const nights = new Map<string, Night>();
  let session: ActiveSession | null = null;
  const net = { online: true, forbidden: false };
  const guard = () => {
    if (net.forbidden) throw new RemoteForbiddenError('rls');
    if (!net.online) throw new Error('réseau');
  };
  const api: RemoteApi = {
    async fetchNights() { guard(); return [...nights.values()]; },
    async upsertNight(n) { guard(); nights.set(n.id, n); },
    async deleteNight(id) { guard(); nights.delete(id); },
    async fetchSession() { guard(); return session; },
    async putSession(s) { guard(); session = s; },
    async clearSession() { guard(); session = null; },
  };
  return { api, nights, net, getSession: () => session };
}

let server: ReturnType<typeof fakeServer>;
let kvMac: KeyValueStore;
let mac: SyncedStorage;
let phone: SyncedStorage;

beforeEach(() => {
  server = fakeServer();
  kvMac = createMemoryStore();
  mac = createSyncedStorage(kvMac, server.api);
  phone = createSyncedStorage(createMemoryStore(), server.api);
});

describe('stockage synchronisé', () => {
  it('écrit en local tout de suite et envoie au serveur', async () => {
    await mac.saveNight(n1);
    expect((await mac.getNights()).map((n) => n.id)).toEqual([n1.id]);
    await mac.flush();
    expect(server.nights.has(n1.id)).toBe(true);
    expect(mac.getStatus().pending).toBe(0);
  });

  it('une nuit notée sur le Mac apparaît sur le téléphone', async () => {
    await mac.saveNight(n2);
    await mac.flush();
    expect(await phone.sync()).toEqual({ changed: true });
    expect((await phone.getNights())[0].dreamText).toBe('Un phare');
  });

  it('hors ligne : rien n’est perdu, tout part au retour du réseau', async () => {
    server.net.online = false;
    await mac.setActiveSession({ sleepStart: '2026-12-12T22:00:00Z' });
    await mac.saveNight(n1);
    await mac.flush();
    expect(mac.getStatus()).toMatchObject({ state: 'offline', pending: 2 });
    expect((await mac.getNights()).length).toBe(1);
    expect(await mac.sync()).toEqual({ changed: false });

    server.net.online = true;
    await mac.sync();
    expect(server.nights.has(n1.id)).toBe(true);
    expect(server.getSession()).toEqual({ sleepStart: '2026-12-12T22:00:00Z' });
    expect(mac.getStatus().pending).toBe(0);
  });

  it('une suppression se propage à l’autre appareil', async () => {
    await mac.saveNight(n1);
    await mac.saveNight(n2);
    await mac.flush();
    await phone.sync();
    await phone.deleteNight(n1.id);
    await phone.flush();
    await mac.sync();
    expect((await mac.getNights()).map((n) => n.id)).toEqual([n2.id]);
  });

  it('envoie les nuits notées avant la connexion (migration du mode local)', async () => {
    await createLocalStorage(kvMac).saveNight(n1); // nuit écrite par la V1 100 % locale
    await mac.sync();
    await mac.flush();
    expect(server.nights.has(n1.id)).toBe(true);
    expect((await mac.getNights()).map((n) => n.id)).toEqual([n1.id]);
  });

  it('s’endormir sur le Mac, se réveiller sur le téléphone', async () => {
    await mac.setActiveSession({ sleepStart: '2026-12-12T22:00:00Z' });
    await mac.flush();
    await phone.sync();
    expect(await phone.getActiveSession()).toEqual({ sleepStart: '2026-12-12T22:00:00Z' });

    await phone.saveNight(n2);
    await phone.clearActiveSession();
    await phone.flush();
    expect(await mac.sync()).toEqual({ changed: true });
    expect(await mac.getActiveSession()).toBeNull();
    expect((await mac.getNights()).map((n) => n.id)).toEqual([n2.id]);
  });

  it('une modification du rêve se propage', async () => {
    await mac.saveNight(n2);
    await mac.flush();
    await phone.sync();
    await phone.updateNight(n2.id, { dreamText: 'Un phare dans la neige' });
    await phone.flush();
    await mac.sync();
    expect((await mac.getNights())[0].dreamText).toBe('Un phare dans la neige');
  });

  it('compte non autorisé : statut « forbidden », données locales gardées', async () => {
    server.net.forbidden = true;
    await mac.saveNight(n1);
    await mac.flush();
    expect(mac.getStatus().state).toBe('forbidden');
    expect((await mac.getNights()).length).toBe(1);
  });

  it('reset vide le cache local', async () => {
    await mac.saveNight(n1);
    mac.reset();
    expect(await mac.getNights()).toEqual([]);
    expect(mac.getStatus().pending).toBe(0);
  });
});
