import { IncidentState } from './IncidentState.ts';

/** Terminal state: every action is rejected. */
export class ClosedState extends IncidentState {
  readonly name = 'CLOSED' as const;
}
