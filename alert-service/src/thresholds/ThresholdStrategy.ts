import type { DetectionEvent } from '../../../shared/src/index.ts';

/**
 * Strategy pattern: how confident must a detection be before staff are disturbed?
 * Each zone is configured with one strategy (zones.threshold_strategy), and an
 * admin can switch it at runtime from the Settings page.
 */
export interface ThresholdStrategy {
  readonly name: string;
  readonly description: string;
  /** Minimum confidence for this event type. */
  threshold(type: DetectionEvent['type']): number;
}

export function shouldAlert(strategy: ThresholdStrategy, event: DetectionEvent): boolean {
  return event.confidence >= strategy.threshold(event.type);
}
