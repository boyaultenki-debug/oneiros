import { beforeEach, describe, expect, it } from 'vitest';
import { createLocalStorage, createMemoryStore, STORAGE_KEYS, type KeyValueStore, type OneirosStorage } from './storage';
import { buildNight } from './domain/night';

const now = '2026-12-13T06:00:00Z';
const n1 = buildNight({ sleepStart: '2026-12-11T22:00:00Z', wakeEnd: '2026-12-12T06:00:00Z', dreamed: false, now });
const n2 = buildNight({ sleepStart: '2026-12-12T22:00:00Z', wakeEnd: '2026-12-13T06:00:00Z', dreamed: true, dreamText: 'Un phare', now });

let kv: KeyValueStore;
let s: OneirosStorage;
beforeEach(() => {
  kv = createMemoryStore();
  s = createLocalStorage(kv);
});

describe('stockage local', () => {
  it('est vide au départ', async () => {
    expect(await s.getNights()).toEqual([]);
    expect(await s.getActiveSession()).toBeNull();
    expect(await s.getDreamDraft()).toBe('');
  });

  it('enregistre, trie et remplace sans dupliquer', async () => {
    await s.saveNight(n1);
    await s.saveNight(n2);
    await s.saveNight(n2);
    expect((await s.getNights()).map((n) => n.id)).toEqual([n2.id, n1.id]);
  });

  it('met à jour le texte du rêve et le supprime si vide', async () => {
    await s.saveNight(n2);
    const u = await s.updateNight(n2.id, { dreamText: '  Un phare dans la neige ' });
    expect(u.dreamText).toBe('Un phare dans la neige');
    const v = await s.updateNight(n2.id, { dreamText: '' });
    expect(v).not.toHaveProperty('dreamText');
    expect(v.durationMinutes).toBe(n2.durationMinutes);
  });

  it('supprime une nuit', async () => {
    await s.saveNight(n1);
    await s.saveNight(n2);
    await s.deleteNight(n1.id);
    expect((await s.getNights()).map((n) => n.id)).toEqual([n2.id]);
  });

  it('persiste et efface la session active', async () => {
    await s.setActiveSession({ sleepStart: '2026-12-12T22:00:00Z' });
    // un autre « onglet » relit le même magasin
    expect(await createLocalStorage(kv).getActiveSession()).toEqual({ sleepStart: '2026-12-12T22:00:00Z' });
    await s.clearActiveSession();
    expect(await s.getActiveSession()).toBeNull();
  });

  it('résiste à des données corrompues', async () => {
    kv.setItem(STORAGE_KEYS.nights, '{pas du json');
    kv.setItem(STORAGE_KEYS.activeSession, '{"sleepStart":42}');
    expect(await s.getNights()).toEqual([]);
    expect(await s.getActiveSession()).toBeNull();
    kv.setItem(STORAGE_KEYS.nights, JSON.stringify([n1, { id: 'x' }]));
    expect(await s.getNights()).toEqual([n1]);
  });

  it('gère le brouillon', async () => {
    await s.setDreamDraft('Je volais');
    expect(await s.getDreamDraft()).toBe('Je volais');
    await s.clearDreamDraft();
    expect(await s.getDreamDraft()).toBe('');
  });

  it('mémorise le rituel replié', async () => {
    expect(await s.getRitualCollapsed()).toBe(false);
    await s.setRitualCollapsed(true);
    expect(await createLocalStorage(kv).getRitualCollapsed()).toBe(true);
  });

  it('remet les coches du rituel à zéro à chaque nouvelle nuit', async () => {
    await s.setRitualChecks('2026-12-18', ['relire', 'intention']);
    expect(await s.getRitualChecks('2026-12-18')).toEqual(['relire', 'intention']);
    expect(await s.getRitualChecks('2026-12-19')).toEqual([]);
    expect(kv.getItem(STORAGE_KEYS.ritualChecks)).toContain('2026-12-18'); // clé séparée, datée
  });
});
