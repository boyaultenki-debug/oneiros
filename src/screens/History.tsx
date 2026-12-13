import type { Night } from '../domain/types';
import { buildExport, dreamExcerpt } from '../domain/night';
import { formatClock, formatDuration, formatDurationLong, formatNightDay, isoDay } from '../domain/time';
import { hrefFor } from '../useHashRoute';
import { capitalize, Heading } from '../components/Screen';

function downloadJson(nights: Night[]) {
  const now = new Date().toISOString();
  const blob = new Blob([JSON.stringify(buildExport(nights, now), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `oneiros-${isoDay(now)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function History({ nights, onExported }: { nights: Night[]; onExported: (count: number) => void }) {
  return (
    <main className="page">
      <header className="page-top">
        <a className="link-quiet" href={hrefFor.flow}>
          <span aria-hidden="true">←</span> Retour
        </a>
        <span className="eyebrow">
          {nights.length} nuit{nights.length > 1 ? 's' : ''}
        </span>
      </header>

      <Heading className="title title--page">Historique</Heading>

      {nights.length === 0 ? (
        <p className="empty">Aucune nuit pour l’instant. La première apparaîtra ici après ton réveil.</p>
      ) : (
        <ul className="night-list">
          {nights.map((n) => (
            <li key={n.id}>
              <a className="night-row" href={hrefFor.night(n.id)}>
                <span className="night-row-head">
                  <span className="night-row-date">{capitalize(formatNightDay(n.wakeEnd))}</span>
                  <span className="night-row-dur">
                    <span aria-hidden="true">{formatDuration(n.durationMinutes)}</span>
                    <span className="visually-hidden">, {formatDurationLong(n.durationMinutes)}</span>
                  </span>
                </span>
                <span className="night-row-times">
                  {formatClock(n.sleepStart)} → {formatClock(n.wakeEnd)}
                </span>
                <span className={`night-row-dream${n.dreamText ? '' : ' is-empty'}`}>
                  {n.dreamText ? dreamExcerpt(n.dreamText) : n.dreamed ? 'Rêve, sans récit' : 'Sans rêve'}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className="page-actions">
        <button
          type="button"
          className="btn btn-glass"
          disabled={nights.length === 0}
          onClick={() => {
            downloadJson(nights);
            onExported(nights.length);
          }}
        >
          Exporter en JSON
        </button>
      </div>
    </main>
  );
}
