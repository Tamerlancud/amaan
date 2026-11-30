import type { IncidentStateName } from '../../../shared/src/index.ts';
import type { IncidentState } from './IncidentState.ts';
import { DetectedState } from './Detected.ts';
import { AlertedState } from './Alerted.ts';
import { UnderReviewState } from './UnderReview.ts';
import { ConfirmedState } from './Confirmed.ts';
import { DismissedState } from './Dismissed.ts';
import { ReportDraftedState } from './ReportDrafted.ts';
import { ApprovedState } from './Approved.ts';
import { ParentNotifiedState } from './ParentNotified.ts';
import { ClosedState } from './Closed.ts';

export { IncidentState };

/** Rebuild a state object from the name stored in the database. */
export function stateFromName(name: IncidentStateName): IncidentState {
  switch (name) {
    case 'DETECTED': return new DetectedState();
    case 'ALERTED': return new AlertedState();
    case 'UNDER_REVIEW': return new UnderReviewState();
    case 'CONFIRMED': return new ConfirmedState();
    case 'DISMISSED': return new DismissedState();
    case 'REPORT_DRAFTED': return new ReportDraftedState();
    case 'APPROVED': return new ApprovedState();
    case 'PARENT_NOTIFIED': return new ParentNotifiedState();
    case 'CLOSED': return new ClosedState();
  }
}
