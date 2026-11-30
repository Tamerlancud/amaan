import { IncidentState } from './IncidentState.ts';
import { ClosedState } from './Closed.ts';

/** False alarm. Counts towards the false-alarm rate. Can only be closed. */
export class DismissedState extends IncidentState {
  readonly name = 'DISMISSED' as const;
  override close() { return new ClosedState(); }
}
