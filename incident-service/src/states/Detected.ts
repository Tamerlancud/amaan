import { IncidentState } from './IncidentState.ts';
import { AlertedState } from './Alerted.ts';

/** Event passed the threshold and an incident record exists; nobody has been alerted yet. */
export class DetectedState extends IncidentState {
  readonly name = 'DETECTED' as const;
  override alert() { return new AlertedState(); }
}
