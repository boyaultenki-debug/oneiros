import { useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Orb } from '../components/Orb';
import { Heading, Screen } from '../components/Screen';

function frenchError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('not confirmed')) return 'Confirme d’abord ton adresse : clique sur le lien reçu par e-mail.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ce compte existe déjà : connecte-toi.';
  if (m.includes('password') && m.includes('6')) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Trop de tentatives. Réessaie dans quelques minutes.';
  if (m.includes('fetch') || m.includes('network')) return 'Pas de connexion internet.';
  return message;
}

export function Login({ client }: { client: SupabaseClient }) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'signIn') {
        const { error: err } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (err) setError(frenchError(err.message));
      } else {
        const { data, error: err } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + window.location.pathname },
        });
        if (err) setError(frenchError(err.message));
        else if (!data.session) {
          setInfo('Compte créé. Ouvre l’e-mail de confirmation, clique sur le lien, puis reviens te connecter ici.');
          setMode('signIn');
        }
      }
    } catch (err) {
      setError(frenchError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Orb variant="day" />
      <div className="stage">
        <Screen
          top={<span className="brand">Oneiros</span>}
          actions={
            <>
              <button type="submit" form="login-form" className="btn btn-primary" disabled={busy}>
                {busy ? '…' : mode === 'signIn' ? 'Se connecter' : 'Créer mon compte'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setMode(mode === 'signIn' ? 'signUp' : 'signIn');
                  setError(null);
                }}
              >
                {mode === 'signIn' ? 'Première fois ? Créer mon compte' : 'J’ai déjà un compte'}
              </button>
            </>
          }
        >
          <Heading focus={false}>{mode === 'signIn' ? 'Connexion' : 'Nouveau compte'}</Heading>
          <p className="lead">Tes nuits, synchronisées entre ton téléphone et ton ordinateur.</p>
          <form id="login-form" className="login-form" onSubmit={submit}>
            <label className="field-label" htmlFor="login-email">
              E-mail
            </label>
            <input
              id="login-email"
              className="field field--input"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <label className="field-label" htmlFor="login-password">
              Mot de passe
            </label>
            <input
              id="login-password"
              className="field field--input"
              type="password"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {info && (
              <p className="hint" role="status">
                {info}
              </p>
            )}
          </form>
        </Screen>
      </div>
    </>
  );
}
