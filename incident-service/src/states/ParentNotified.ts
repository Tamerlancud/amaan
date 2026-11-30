import { IncidentState } from './IncidentState.ts';
import { ClosedState } from './Closed.ts';

/** Text-only notification delivered to the parent portal. */
export class ParentNotifiedState extends IncidentState {
  readonly name = 'PARENT_NOTIFIED' as const;
  override close() { return new ClosedState(); }
}
