import type { DB } from './db/db.ts';
import type { EventBus } from '../../broker/src/eventBus.ts';
import type { AuditLog } from '../../audit-log/src/index.ts';
import type { Role } from '../../shared/src/index.ts';

/** Real-time push to browsers (implemented with Socket.io in socket.ts). */
export interface Notifier {
  toUsers(userIds: number[], event: string, payload: unknown): void;
  toRole(role: Role, event: string, payload: unknown): void;
}

/** What every backend service receives from the host process. */
export interface ServiceContext {
  db: DB;
  bus: EventBus;
  notifier: Notifier;
  audit: AuditLog;
}
