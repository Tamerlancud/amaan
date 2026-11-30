import { fileURLToPath } from 'node:url';

/** Runtime configuration. All values can be overridden with environment variables. */
/** `--demo` flag (npm run start:demo): shorter timers so escalation can be shown live. */
const demo = process.argv.includes('--demo');

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'amaan-demo-secret-change-me',
  /** Escalate to security if nobody opens the alert within this many seconds. */
  escalationSeconds: Number(process.env.ESCALATION_SECONDS ?? (demo ? 20 : 60)),
  /** Events and clips older than this are deleted automatically. */
  retentionDays: Number(process.env.RETENTION_DAYS ?? 7),
  /** How often the retention job runs (short for the demo). */
  retentionIntervalSeconds: Number(process.env.RETENTION_INTERVAL_SECONDS ?? (demo ? 15 : 30)),
  dbFile: process.env.DB_FILE ?? fileURLToPath(new URL('../../data/amaan.db', import.meta.url)),
};
