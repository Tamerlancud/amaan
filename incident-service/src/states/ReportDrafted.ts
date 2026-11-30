import { IncidentState } from './IncidentState.ts';
import { ApprovedState } from './Approved.ts';

/** A draft exists. The teacher edits and submits it; only an admin can approve. */
export class ReportDraftedState extends IncidentState {
  readonly name = 'REPORT_DRAFTED' as const;
  override approve() { return new ApprovedState(); }
}
