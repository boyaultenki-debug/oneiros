import type { Night } from '../domain/types';
import { formatDuration, formatDurationLong, formatNightDay } from '../domain/time';
import { hrefFor } from '../useHashRoute';
import { capitalize, Heading, Screen } from '../components/Screen';
import { RitualCard, type RitualStore } from '../components/RitualCard';

export function Home({ nights, ritualStore, onSleep }: { nights: Night[]; ritualStore: RitualStore; onSleep: () => void }) {
  const lastNight = nights[0];
  return (
    <Screen
      aside={<RitualCard nights={nights} store={ritualStore} />}
      top={
        <>
          <span className="brand">Oneiros</span>
          <a className="link-quiet" href={hrefFor.history}>
            Historique
          </a>
        </>
      }
      actions={
        <button type="button" className="btn btn-primary" onClick={onSleep}>
          Je m’endors
        </button>
      }
    >
      <p className="eyebrow">{capitalize(formatNightDay(new Date().toISOString()))}</p>
      <Heading>Prêt pour la nuit</Heading>
      {lastNight ? (
        <p className="summary">
          <span className="summary-label">Dernière nuit</span>
          <span aria-hidden="true">{formatDuration(lastNight.durationMinutes)}</span>
          <span className="visually-hidden">{formatDurationLong(lastNight.durationMinutes)},</span>
          <span className="summary-dot" aria-hidden="true">·</span>
          <span>{lastNight.dreamed ? 'rêvé' : 'sans rêve'}</span>
        </p>
      ) : (
        <p className="summary">Aucune nuit enregistrée pour l’instant.</p>
      )}
    </Screen>
  );
}
