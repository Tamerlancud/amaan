import { IncidentState } from './IncidentState.ts';
import { ReportDraftedState } from './ReportDrafted.ts';

/** Staff confirmed it is a real incident; report-service will draft a report. */
export class ConfirmedState extends IncidentState {
  readonly name = 'CONFIRMED' as const;
  override draftReport() { return new ReportDraftedState(); }
}
