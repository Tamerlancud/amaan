import type { ThresholdStrategy } from './ThresholdStrategy.ts';
import type { EventType } from '../../../shared/src/index.ts';

/** Busy areas (canteen at lunch) where crowding is normal: fewer false alarms. */
export class StrictStrategy implements ThresholdStrategy {
  readonly name = 'STRICT';
  readonly description = 'Crowding needs 90%, fight and person-down need 80%';
  threshold(type: EventType) {
    return type === 'CROWDING' ? 0.9 : 0.8;
  }
}
