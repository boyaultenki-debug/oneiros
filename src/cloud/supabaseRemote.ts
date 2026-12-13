import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActiveSession, Night, SessionStage } from '../domain/types';
import { RemoteForbiddenError, type RemoteApi } from './remote';

interface NightRow {
  id: string;
  sleep_start: string;
  wake_end: string;
  duration_minutes: number;
  dreamed: boolean;
  dream_text: string | null;
  created_at: string;
}

interface SessionRow {
  sleep_start: string;
  wake_end: string | null;
  stage: SessionStage | null;
}

/** Postgres renvoie « +00:00 » : on normalise en ISO « Z » comme côté app. */
const iso = (v: string) => new Date(v).toISOString();

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  // 42501 = refus RLS ; PGRST301 / 401 = jeton invalide
  if (error.code === '42501' || error.code === 'PGRST301') throw new RemoteForbiddenError(error.message);
  throw new Error(error.message);
}

export function createSupabaseRemote(db: SupabaseClient, userId: string): RemoteApi {
  return {
    async fetchNights() {
      const { data, error } = await db
        .from('oneiros_nights')
        .select('id, sleep_start, wake_end, duration_minutes, dreamed, dream_text, created_at')
        .order('sleep_start', { ascending: false });
      check(error);
      return (data as NightRow[]).map(
        (r): Night => ({
          id: r.id,
          sleepStart: iso(r.sleep_start),
          wakeEnd: iso(r.wake_end),
          durationMinutes: r.duration_minutes,
          dreamed: r.dreamed,
          ...(r.dream_text ? { dreamText: r.dream_text } : {}),
          createdAt: iso(r.created_at),
        }),
      );
    },
    async upsertNight(n) {
      const { error } = await db.from('oneiros_nights').upsert(
        {
          user_id: userId,
          id: n.id,
          sleep_start: n.sleepStart,
          wake_end: n.wakeEnd,
          duration_minutes: n.durationMinutes,
          dreamed: n.dreamed,
          dream_text: n.dreamText ?? null,
          created_at: n.createdAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,id' },
      );
      check(error);
    },
    async deleteNight(id) {
      const { error } = await db.from('oneiros_nights').delete().eq('user_id', userId).eq('id', id);
      check(error);
    },
    async fetchSession() {
      const { data, error } = await db
        .from('oneiros_sessions')
        .select('sleep_start, wake_end, stage')
        .eq('user_id', userId)
        .maybeSingle();
      check(error);
      const r = data as SessionRow | null;
      if (!r) return null;
      const s: ActiveSession = { sleepStart: iso(r.sleep_start) };
      if (r.wake_end) s.wakeEnd = iso(r.wake_end);
      if (r.stage) s.stage = r.stage;
      return s;
    },
    async putSession(s) {
      const { error } = await db.from('oneiros_sessions').upsert(
        {
          user_id: userId,
          sleep_start: s.sleepStart,
          wake_end: s.wakeEnd ?? null,
          stage: s.stage ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
      check(error);
    },
    async clearSession() {
      const { error } = await db.from('oneiros_sessions').delete().eq('user_id', userId);
      check(error);
    },
  };
}
