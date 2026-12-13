import { useEffect, useState } from 'react';
import type { Night } from '../domain/types';
import { formatDuration } from '../domain/time';
import { Screen } from '../components/Screen';

/** Confirmation ~2 s, puis fondu et retour à l'accueil. L'annonce vocale est faite par la zone aria-live de l'App. */
export function Saved({ night, onDone }: { night: Night; onDone: () => void }) {
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const fade = window.setTimeout(() => setClosing(true), 1700);
    const done = window.setTimeout(onDone, 2400);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(done);
    };
  }, [onDone]);

  return (
    <Screen className={`screen--saved${closing ? ' is-closing' : ''}`}>
      <p className="saved-msg" aria-hidden="true">
        Nuit enregistrée <span className="summary-dot">·</span> {formatDuration(night.durationMinutes)}
      </p>
      <p className="summary" aria-hidden="true">
        {night.dreamed ? 'Ton rêve est gardé.' : 'Belle journée.'}
      </p>
    </Screen>
  );
}
