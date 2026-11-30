import type { IncidentAction, IncidentStateName } from '../../shared/src/index.ts';
import { stateFromName, type IncidentState } from './states/index.ts';

/** Context object of the State pattern. It delegates every action to its current state. */
export class Incident {
  private state: IncidentState;

  constructor(public readonly id: number, stateName: IncidentStateName) {
    this.state = stateFromName(stateName);
  }

  get stateName(): IncidentStateName {
    return this.state.name;
  }

  allowedActions(): IncidentAction[] {
    return this.state.allowedActions();
  }

  /** Apply an action. Throws InvalidTransitionError if the current state rejects it. */
  apply(action: IncidentAction): { from: IncidentStateName; to: IncidentStateName } {
    const from = this.state.name;
    this.state = this.state[action]();
    return { from, to: this.state.name };
  }
}
