import type { DB } from '../../../api-gateway/src/db/db.ts';
import type { ThresholdStrategy } from './ThresholdStrategy.ts';
import { StandardStrategy } from './StandardStrategy.ts';
import { StrictStrategy } from './StrictStrategy.ts';
import { SensitiveStrategy } from './SensitiveStrategy.ts';

/** Registry of available strategies. Adding a new one = one class + one line here. */
export const STRATEGIES: Record<string, ThresholdStrategy> = {
  STANDARD: new StandardStrategy(),
  STRICT: new StrictStrategy(),
  SENSITIVE: new SensitiveStrategy(),
};

/** Looks up the strategy configured for a zone (read on every event, so admin changes apply instantly). */
export class ZoneThresholdPolicy {
  constructor(private db: DB) {}

  strategyFor(zoneId: string): ThresholdStrategy {
    const row = this.db.prepare('SELECT threshold_strategy FROM zones WHERE id = ?').get(zoneId) as { threshold_strategy: string } | undefined;
    return STRATEGIES[row?.threshold_strategy ?? 'STANDARD'] ?? STRATEGIES.STANDARD;
  }
}
