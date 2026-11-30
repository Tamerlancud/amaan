import { IncidentState } from './IncidentState.ts';
import { ConfirmedState } from './Confirmed.ts';
import { DismissedState } from './Dismissed.ts';

/** A staff member opened the alert and is checking the situation. */
export class UnderReviewState extends IncidentState {
  readonly name = 'UNDER_REVIEW' as const;
  override confirm() { return new ConfirmedState(); }
  override dismiss() { return new DismissedState(); }
}
