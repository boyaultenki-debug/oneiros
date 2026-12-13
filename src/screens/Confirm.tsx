import { durationMinutes, formatClock, formatDuration, formatDurationLong } from '../domain/time';
import { BigDuration, Heading, Screen } from '../components/Screen';

export function ConfirmShort({ onCancel, onResume }: { onCancel: () => void; onResume: () => void }) {
  return (
    <Screen
      top={<span className="eyebrow">Réveil très rapide</span>}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={onCancel}>
            Annuler la session
          </button>
          <button type="button" className="btn btn-ghost" onClick={onResume}>
            Non, je me rendors
          </button>
        </>
      }
    >
      <Heading>Moins d’une minute</Heading>
      <p className="lead">Tu viens d’appuyer sur « Je m’endors ». On annule cette session&nbsp;?</p>
    </Screen>
  );
}

export function ConfirmLong({
  sleepStart,
  wakeEnd,
  onConfirm,
  onCancel,
}: {
  sleepStart: string;
  wakeEnd: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const minutes = durationMinutes(sleepStart, wakeEnd);
  return (
    <Screen
      top={<span className="eyebrow">Session très longue</span>}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            Enregistrer quand même
          </button>
          <button type="button" className="btn btn-ghost btn-danger" onClick={onCancel}>
            Supprimer cette session
          </button>
        </>
      }
    >
      <BigDuration text={formatDuration(minutes)} spoken={formatDurationLong(minutes)} />
      <Heading>Plus de 16 heures</Heading>
      <p className="lead">
        Coucher à {formatClock(sleepStart)}, réveil à {formatClock(wakeEnd)}. Tu as peut-être oublié d’appuyer sur
        « Je me réveille ».
      </p>
    </Screen>
  );
}
