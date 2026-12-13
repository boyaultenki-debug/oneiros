import type { Night } from '../domain/types';
import { buildExport, dreamExcerpt } from '../domain/night';
import { formatClock, formatDuration, formatDurationLong, formatNightDay, isoDay } from '../domain/time';
import { hrefFor } from '../useHashRoute';
import { capitalize, Heading } from '../components/Screen';
import { useEffect, useState } from 'react';
import type { Account } from '../App';
import { describeStatus, useSyncStatus } from '../cloud/useSyncStatus';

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

function AccountBar({ account }: { account: Account }) {
  const status = useSyncStatus(account.storage);
  const [confirm, setConfirm] = useState(false);
  const pending = status?.pending ?? 0;
  return (
    <section className="account" aria-label="Compte">
      <p className="account-line">
        <span className="account-email">{account.email}</span>
        {status && (
          <span className={`sync-pill sync-pill--${status.state}`} role="status">
            {describeStatus(status)}
          </span>
        )}
      </p>
      {confirm ? (
        <div className="confirm-box">
          <p className="lead">
            {pending > 0
              ? `${pending} changement${pending > 1 ? 's' : ''} pas encore envoyé${pending > 1 ? 's' : ''} sera perdu. Se déconnecter quand même ?`
              : 'Se déconnecter de cet appareil ? Tes nuits restent en ligne.'}
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn-glass" onClick={() => setConfirm(false)}>
              Annuler
            </button>
            <button type="button" className="btn btn-glass btn-danger" onClick={() => void account.signOut()}>
              Déconnexion
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="link-quiet" onClick={() => setConfirm(true)}>
          Se déconnecter
        </button>
      )}
    </section>
  );
}

export function History({
  nights,
  account,
  onRefresh,
  onExported,
}: {
  nights: Night[];
  account?: Account;
  onRefresh: () => Promise<void>;
  onExported: (count: number) => void;
}) {
  // En arrivant sur l'historique, on rapatrie ce qui a été noté sur l'autre appareil.
  useEffect(() => {
    void onRefresh();
  }, [onRefresh]);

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

      {account && <AccountBar account={account} />}
    </main>
  );
}
