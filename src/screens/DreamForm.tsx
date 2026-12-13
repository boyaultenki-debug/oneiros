import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { durationMinutes, formatDuration } from '../domain/time';
import { Screen } from '../components/Screen';

export function DreamForm({
  sleepStart,
  wakeEnd,
  loadDraft,
  saveDraft,
  onSubmit,
  onBack,
}: {
  sleepStart: string;
  wakeEnd: string;
  loadDraft: () => Promise<string>;
  saveDraft: (text: string) => Promise<void>;
  onSubmit: (text: string) => Promise<void>;
  onBack: () => void;
}) {
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  // Récupère le brouillon (rechargement de page en pleine saisie).
  useEffect(() => {
    let alive = true;
    loadDraft()
      .then((draft) => alive && setText((t) => t || draft))
      .finally(() => {
        if (!alive) return;
        setLoaded(true);
        ref.current?.focus();
      });
    return () => {
      alive = false;
    };
  }, [loadDraft]);

  // Sauvegarde le brouillon à chaque frappe (une fois le brouillon existant chargé).
  useEffect(() => {
    if (!loaded) return;
    saveDraft(text).then(() => setDraftSaved(text.length > 0), () => setDraftSaved(false));
  }, [text, loaded, saveDraft]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit(text);
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
  };

  return (
    <Screen
      align="start"
      className="screen--form"
      top={
        <>
          <button type="button" className="link-quiet" onClick={onBack}>
            <span aria-hidden="true">←</span> Retour
          </button>
          <span className="eyebrow">{formatDuration(durationMinutes(sleepStart, wakeEnd))}</span>
        </>
      }
      actions={
        <button type="submit" form="dream-form" className="btn btn-primary" disabled={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      }
    >
      <form id="dream-form" className="dream-form" onSubmit={submit}>
        <h1 className="visually-hidden">Ton rêve</h1>
        <label htmlFor="dream-text" className="title title--form">
          Raconte ton rêve
        </label>
        <textarea
          id="dream-text"
          ref={ref}
          className="field field--dream"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Lieux, personnes, sensations… même un fragment."
          aria-describedby="draft-status"
          spellCheck
          autoCapitalize="sentences"
        />
        <p id="draft-status" className="hint">
          {draftSaved ? 'Brouillon gardé sur cet appareil.' : 'Le texte est gardé pendant que tu écris.'}
        </p>
      </form>
    </Screen>
  );
}
