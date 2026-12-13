import { formatClock } from '../domain/time';
import { Heading, Screen } from '../components/Screen';

export function Sleeping({ sleepStart, onWake }: { sleepStart: string; onWake: () => void }) {
  return (
    <Screen
      className="screen--sleep"
      top={<span className="eyebrow">Sommeil en cours</span>}
      actions={
        <button type="button" className="btn btn-glass btn-wake" onClick={onWake}>
          Je me réveille
        </button>
      }
    >
      <Heading>Bonne nuit</Heading>
      <p className="summary">
        Coucher à <time dateTime={sleepStart}>{formatClock(sleepStart)}</time>
      </p>
    </Screen>
  );
}
