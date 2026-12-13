/** Contrat minimal avec le serveur. Implémenté par Supabase (supabaseRemote.ts) ou par un faux en test. */
import type { ActiveSession, Night } from '../domain/types';

export interface RemoteApi {
  fetchNights(): Promise<Night[]>;
  upsertNight(night: Night): Promise<void>;
  deleteNight(id: string): Promise<void>;
  fetchSession(): Promise<ActiveSession | null>;
  putSession(session: ActiveSession): Promise<void>;
  clearSession(): Promise<void>;
}

/** Erreur « tu n'as pas le droit » (compte non autorisé) : inutile de réessayer en boucle. */
export class RemoteForbiddenError extends Error {}
