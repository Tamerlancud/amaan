import { IncidentState } from './IncidentState.ts';
import { UnderReviewState } from './UnderReview.ts';

/** Staff have been alerted; the escalation timer is running. */
export class AlertedState extends IncidentState {
  readonly name = 'ALERTED' as const;
  override review() { return new UnderReviewState(); }
}
