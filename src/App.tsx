import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useOneiros } from './useOneiros';
import type { OneirosStorage } from './storage';
import type { SyncedStorage } from './cloud/syncedStorage';
import { useHashRoute } from './useHashRoute';
import { formatDurationLong } from './domain/time';
import { Orb, type OrbVariant } from './components/Orb';
import { Home } from './screens/Home';
import { Sleeping } from './screens/Sleeping';
import { ConfirmLong, ConfirmShort } from './screens/Confirm';
import { Wake } from './screens/Wake';
import { DreamForm } from './screens/DreamForm';
import { Saved } from './screens/Saved';
import { History } from './screens/History';
import { NightDetail } from './screens/NightDetail';

/** Compte connecté (mode cloud). Absent en mode 100 % local. */
export interface Account {
  email: string;
  storage: SyncedStorage;
  signOut: () => Promise<void>;
  changePassword: (password: string) => Promise<string | null>;
}

export default function App({ storage, account }: { storage: OneirosStorage; account?: Account }) {
  const { state, nights, error, clearError, actions, nightActions } = useOneiros(storage);
  const route = useHashRoute();
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((msg: string) => {
    setAnnouncement('');
    requestAnimationFrame(() => setAnnouncement(msg));
  }, []);

  const inFlow = route.view === 'flow';
  const sleepMode = inFlow && state.phase === 'sleeping';

  // Mode sommeil : tout l'écran s'assombrit (fond, couleur de la barre d'état).
  useEffect(() => {
    document.documentElement.dataset.mode = sleepMode ? 'sleep' : 'day';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sleepMode ? '#060708' : '#0E0F11');
  }, [sleepMode]);

  useEffect(() => {
    if (state.phase === 'saved') announce(`Nuit enregistrée : ${formatDurationLong(state.night.durationMinutes)}.`);
  }, [state, announce]);

  const orb: OrbVariant = !inFlow ? 'quiet' : sleepMode ? 'sleep' : state.phase === 'saved' ? 'saved' : 'day';

  let screen: ReactNode = null;
  if (route.view === 'history') {
    screen = (
      <History
        nights={nights}
        account={account}
        onRefresh={nightActions.refresh}
        onExported={(n) => announce(`${n} nuit${n > 1 ? 's' : ''} exportée${n > 1 ? 's' : ''}.`)}
      />
    );
  } else if (route.view === 'night') {
    screen = (
      <NightDetail
        key={route.id}
        night={nights.find((n) => n.id === route.id)}
        onUpdate={nightActions.update}
        onDelete={nightActions.remove}
        announce={announce}
      />
    );
  } else {
    switch (state.phase) {
      case 'loading':
        screen = null;
        break;
      case 'idle':
        screen = <Home nights={nights} ritualStore={storage} onSleep={actions.sleep} />;
        break;
      case 'sleeping':
        screen = <Sleeping sleepStart={state.sleepStart} onWake={actions.wake} />;
        break;
      case 'confirmShort':
        screen = <ConfirmShort onCancel={actions.cancelSession} onResume={actions.resumeSleep} />;
        break;
      case 'confirmLong':
        screen = (
          <ConfirmLong
            sleepStart={state.sleepStart}
            wakeEnd={state.wakeEnd}
            onConfirm={actions.confirmLong}
            onCancel={actions.cancelSession}
          />
        );
        break;
      case 'wake':
      case 'noDream':
        screen = (
          <Wake
            sleepStart={state.sleepStart}
            wakeEnd={state.wakeEnd}
            onYes={actions.answerYes}
            onNo={actions.answerNo}
            busy={state.phase === 'noDream'}
          />
        );
        break;
      case 'dreamForm':
        screen = (
          <DreamForm
            sleepStart={state.sleepStart}
            wakeEnd={state.wakeEnd}
            loadDraft={actions.loadDraft}
            saveDraft={actions.saveDraft}
            onSubmit={actions.submitDream}
            onBack={actions.backToQuestion}
          />
        );
        break;
      case 'saved':
        screen = <Saved night={state.night} onDone={actions.dismiss} />;
        break;
    }
  }

  // La clé relance le fondu d'entrée à chaque changement d'écran ('noDream' garde l'écran du réveil).
  const screenKey = inFlow ? (state.phase === 'noDream' ? 'wake' : state.phase) : route.view;

  return (
    <>
      <Orb variant={orb} />
      <div className="stage" key={screenKey}>
        {screen}
      </div>
      {error && (
        <div className="toast" role="alert">
          <span>{error}</span>
          <button type="button" className="link-quiet" onClick={clearError}>
            Fermer
          </button>
        </div>
      )}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </>
  );
}
