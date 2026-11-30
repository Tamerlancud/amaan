import { STATE_LABEL } from '../format';

const HAPPY = ['DETECTED', 'ALERTED', 'UNDER_REVIEW', 'CONFIRMED', 'REPORT_DRAFTED', 'APPROVED', 'PARENT_NOTIFIED', 'CLOSED'];
const DISMISSED_PATH = ['DETECTED', 'ALERTED', 'UNDER_REVIEW', 'DISMISSED', 'CLOSED'];

/** Visualises the State-pattern lifecycle with the current state highlighted. */
export default function LifecycleStepper({ state, outcome }: { state: string; outcome?: string | null }) {
  const path = state === 'DISMISSED' || outcome === 'DISMISSED' ? DISMISSED_PATH : HAPPY;
  const idx = path.indexOf(state);
  return (
    <ol className="stepper">
      {path.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
          <span className="dot">{i < idx ? '✓' : i + 1}</span>
          <span className="label">{STATE_LABEL[s]}</span>
        </li>
      ))}
    </ol>
  );
}
