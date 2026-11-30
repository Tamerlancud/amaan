/**
 * Retention job (privacy): periodically deletes detection events older than the
 * retention period and every expired clip placeholder. Incidents keep only the
 * summary metadata that the school needs for its records.
 */
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import { SYSTEM_USER } from '../../audit-log/src/index.ts';

export interface RetentionStatus {
  retentionDays: number;
  intervalSeconds: number;
  lastRunAt: number | null;
  lastDeleted: { events: number; clips: number };
  totalDeleted: { events: number; clips: number };
}

export class RetentionJob {
  readonly status: RetentionStatus;
  private timer?: NodeJS.Timeout;

  constructor(private ctx: ServiceContext, retentionDays: number, intervalSeconds: number) {
    this.status = { retentionDays, intervalSeconds, lastRunAt: null, lastDeleted: { events: 0, clips: 0 }, totalDeleted: { events: 0, clips: 0 } };
  }

  start() {
    setTimeout(() => this.run(), 5_000); // first run shortly after start-up, so the demo shows it
    this.timer = setInterval(() => this.run(), this.status.intervalSeconds * 1000);
  }

  stop() {
    clearInterval(this.timer);
  }

  run() {
    const { db } = this.ctx;
    const now = Date.now();
    const cutoff = now - this.status.retentionDays * 86_400_000;
    const result = db.transaction(() => {
      db.prepare('UPDATE incidents SET event_id = NULL WHERE event_id IN (SELECT id FROM events WHERE detected_at < ?)').run(cutoff);
      const events = db.prepare('DELETE FROM events WHERE detected_at < ?').run(cutoff).changes;
      const clips = db.prepare('DELETE FROM clips WHERE expires_at < ?').run(now).changes;
      return { events, clips };
    })();
    this.status.lastRunAt = now;
    this.status.lastDeleted = result;
    this.status.totalDeleted.events += result.events;
    this.status.totalDeleted.clips += result.clips;
    if (result.events || result.clips) {
      console.log(`[retention-job] deleted ${result.events} events and ${result.clips} clips older than ${this.status.retentionDays} days`);
      this.ctx.audit.record(SYSTEM_USER, 'RETENTION_DELETE', null, `${result.events} events, ${result.clips} clips`);
    }
    this.ctx.notifier.toRole('ADMIN', 'retention:run', this.status);
  }
}
