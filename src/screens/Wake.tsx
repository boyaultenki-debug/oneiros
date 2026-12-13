import { durationMinutes, formatClock, formatDuration, formatDurationLong } from '../domain/time';
import { BigDuration, Heading, Screen } from '../components/Screen';

export function Wake({
  sleepStart,
  wakeEnd,
  onYes,
  onNo,
  busy,
}: {
  sleepStart: string;
  wakeEnd: string;
  onYes: () => void;
  onNo: () => void;
  busy: boolean;
}) {
  const minutes = durationMinutes(sleepStart, wakeEnd);
  return (
    <Screen
      top={<span className="eyebrow">Réveil · {formatClock(wakeEnd)}</span>}
      actions={
        <div className="btn-row" role="group" aria-label="Tu as rêvé ?">
          <button type="button" className="btn btn-glass" onClick={onYes} disabled={busy}>
            Oui
          </button>
          <button type="button" className="btn btn-glass" onClick={onNo} disabled={busy}>
            Non
          </button>
        </div>
      }
    >
      <BigDuration text={formatDuration(minutes)} spoken={`Tu as dormi ${formatDurationLong(minutes)}.`} />
      <p className="span-times">
        <time dateTime={sleepStart}>{formatClock(sleepStart)}</time>
        <span className="arrow" aria-label="jusqu’à">→</span>
        <time dateTime={wakeEnd}>{formatClock(wakeEnd)}</time>
      </p>
      <Heading className="question">Tu as rêvé ?</Heading>
    </Screen>
  );
}
