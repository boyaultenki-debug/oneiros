import { useEffect, useMemo, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import App, { type Account } from '../App';
import { browserStore } from '../storage';
import { Orb } from '../components/Orb';
import { createSupabaseRemote } from './supabaseRemote';
import { createSyncedStorage } from './syncedStorage';
import { Login } from './Login';

const LAST_USER_KEY = 'oneiros.lastUser.v1';
interface LastUser {
  id: string;
  email: string;
}

function readLastUser(): LastUser | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Connexion obligatoire en mode cloud. Une fois connecté sur un appareil, on le reste
 * (session Supabase persistée). Hors ligne avec un jeton expiré, on garde l'accès au cache local
 * du dernier compte : l'app doit marcher à 3 h du matin sans réseau.
 */
export function AuthGate({ client }: { client: SupabaseClient }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [client]);

  const last = readLastUser();
  const user: LastUser | null = session?.user
    ? { id: session.user.id, email: session.user.email ?? '' }
    : session === null && last && !navigator.onLine
      ? last
      : null;

  if (session === undefined) return <Orb variant="day" />;
  if (!user) return <Login client={client} />;
  return <SignedIn key={user.id} client={client} user={user} />;
}

function SignedIn({ client, user }: { client: SupabaseClient; user: LastUser }) {
  const storage = useMemo(() => {
    const kv = browserStore();
    const s = createSyncedStorage(kv, createSupabaseRemote(client, user.id));
    const last = readLastUser();
    // Autre compte que la dernière fois sur ce navigateur : on ne mélange pas les données.
    if (last && last.id !== user.id) s.reset();
    localStorage.setItem(LAST_USER_KEY, JSON.stringify(user));
    return s;
  }, [client, user]);

  const account: Account = {
    email: user.email,
    storage,
    signOut: async () => {
      storage.reset();
      localStorage.removeItem(LAST_USER_KEY);
      await client.auth.signOut();
    },
    changePassword: async (password) => {
      const { error } = await client.auth.updateUser({ password });
      if (!error) return null;
      const m = error.message.toLowerCase();
      if (m.includes('different from the old')) return 'Choisis un mot de passe différent de l’actuel.';
      if (m.includes('weak') || m.includes('at least')) return 'Mot de passe trop faible (8 caractères minimum conseillés).';
      if (m.includes('fetch') || m.includes('network')) return 'Pas de connexion internet.';
      return error.message;
    },
  };

  return <App storage={storage} account={account} />;
}
