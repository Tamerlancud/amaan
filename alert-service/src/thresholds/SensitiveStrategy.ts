import type { ThresholdStrategy } from './ThresholdStrategy.ts';
import type { EventType } from '../../../shared/src/index.ts';

/** Low-traffic, safety-critical areas (gate): better a false alarm than a miss. */
export class SensitiveStrategy implements ThresholdStrategy {
  readonly name = 'SENSITIVE';
  readonly description = 'Person-down alerts at 50%, everything else at 55%';
  threshold(type: EventType) {
    return type === 'PERSON_DOWN' ? 0.5 : 0.55;
  }
}
