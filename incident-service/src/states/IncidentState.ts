/**
 * State pattern: each lifecycle state is a class. A state only overrides the
 * actions it accepts and returns the next state. Every other action falls
 * through to the base class, which rejects it with InvalidTransitionError.
 *
 *   DETECTED -> ALERTED -> UNDER_REVIEW -> CONFIRMED -> REPORT_DRAFTED -> APPROVED -> PARENT_NOTIFIED -> CLOSED
 *                                       \-> DISMISSED -> CLOSED                      \-> CLOSED
 */
import { InvalidTransitionError, type IncidentAction, type IncidentStateName } from '../../../shared/src/index.ts';

export abstract class IncidentState {
  abstract readonly name: IncidentStateName;

  alert(): IncidentState { return this.reject('alert'); }
  review(): IncidentState { return this.reject('review'); }
  confirm(): IncidentState { return this.reject('confirm'); }
  dismiss(): IncidentState { return this.reject('dismiss'); }
  draftReport(): IncidentState { return this.reject('draftReport'); }
  approve(): IncidentState { return this.reject('approve'); }
  notifyParent(): IncidentState { return this.reject('notifyParent'); }
  close(): IncidentState { return this.reject('close'); }

  /** Which actions this state accepts (used by the UI to show the right buttons). */
  allowedActions(): IncidentAction[] {
    const all: IncidentAction[] = ['alert', 'review', 'confirm', 'dismiss', 'draftReport', 'approve', 'notifyParent', 'close'];
    return all.filter((a) => (this[a] as unknown) !== (IncidentState.prototype[a] as unknown));
  }

  protected reject(action: IncidentAction): never {
    throw new InvalidTransitionError(this.name, action);
  }
}
