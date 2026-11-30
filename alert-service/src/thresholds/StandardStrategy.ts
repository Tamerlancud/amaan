import type { ThresholdStrategy } from './ThresholdStrategy.ts';

/** Default for most areas. */
export class StandardStrategy implements ThresholdStrategy {
  readonly name = 'STANDARD';
  readonly description = 'All types alert at 70% confidence';
  threshold() {
    return 0.7;
  }
}
