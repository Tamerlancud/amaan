import { IncidentState } from './IncidentState.ts';
import { ParentNotifiedState } from './ParentNotified.ts';
import { ClosedState } from './Closed.ts';

/** Admin approved the report. Parents can now be notified (or it can be closed). */
export class ApprovedState extends IncidentState {
  readonly name = 'APPROVED' as const;
  override notifyParent() { return new ParentNotifiedState(); }
  override close() { return new ClosedState(); }
}
