import { useEffect, useRef, useState } from 'react';
import type { Night } from '../domain/types';
import type { NightPatch } from '../storage';
import { formatClock, formatDuration, formatDurationLong, formatNightDay } from '../domain/time';
import { hrefFor } from '../useHashRoute';
import { BigDuration, capitalize, Heading } from '../components/Screen';

export function NightDetail({
  night,
  onUpdate,
  onDelete,
  announce,
}: {
  night: Night | undefined;
  onUpdate: (id: string, patch: NightPatch) => Promise<Night>;
  onDelete: (id: string) => Promise<void>;
  announce: (msg: string) => void;
}) {
  const [text, setText] = useState(night?.dreamText ?? '');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  const back = (
    <header className="page-top">
      <a className="link-quiet" href={hrefFor.history}>
        <span aria-hidden="true">←</span> Historique
      </a>
    </header>
  );

  if (!night) {
    return (
      <main className="page">
        {back}
        <Heading className="title title--page">Nuit introuvable</Heading>
        <p className="empty">Elle a peut-être été supprimée.</p>
      </main>
    );
  }

  const dirty = text.trim() !== (night.dreamText ?? '');

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const trimmed = text.trim();
      const updated = await onUpdate(night.id, { dreamText: trimmed, dreamed: night.dreamed || trimmed !== '' });
      setText(updated.dreamText ?? '');
      announce('Rêve mis à jour.');
    } catch {
      setErr('La modification n’a pas pu être enregistrée.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onDelete(night.id);
      announce('Nuit supprimée.');
      window.location.hash = hrefFor.history;
    } catch {
      setErr('La suppression a échoué.');
      setBusy(false);
    }
  };

  return (
    <main className="page">
      {back}
      <p className="eyebrow">
        {formatClock(night.sleepStart)} → {formatClock(night.wakeEnd)}
      </p>
      <Heading className="title title--page">{capitalize(formatNightDay(night.wakeEnd))}</Heading>
      <BigDuration
        className="big-num big-num--detail"
        text={formatDuration(night.durationMinutes)}
        spoken={`Durée : ${formatDurationLong(night.durationMinutes)}`}
      />

      <section className="detail-dream" aria-labelledby="dream-label">
        <label id="dream-label" htmlFor="dream-edit" className="eyebrow">
          {night.dreamed ? 'Rêve' : 'Sans rêve noté · tu peux en ajouter un'}
        </label>
        <textarea
          id="dream-edit"
          className="field field--detail"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={night.dreamed ? 'Pas de récit.' : 'Un souvenir est revenu ?'}
        />
        {dirty && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
            Enregistrer les modifications
          </button>
        )}
      </section>

      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}

      <section className="danger-zone">
        {confirming ? (
          <div role="group" aria-labelledby="confirm-del" className="confirm-box">
            <p id="confirm-del" className="lead">
              Supprimer définitivement cette nuit&nbsp;?
            </p>
            <div className="btn-row">
              <button type="button" ref={cancelRef} className="btn btn-glass" onClick={() => setConfirming(false)} disabled={busy}>
                Annuler
              </button>
              <button type="button" className="btn btn-glass btn-danger" onClick={remove} disabled={busy}>
                Supprimer
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost btn-danger" onClick={() => setConfirming(true)}>
            Supprimer cette nuit
          </button>
        )}
      </section>
    </main>
  );
}
