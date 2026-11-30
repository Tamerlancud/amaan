/**
 * Audit log component: an append-only record of every sensitive action
 * (login, view incident, view clip, edit/approve report, tag student, notify parent,
 * denied access, retention deletions). Writes are synchronous so an action
 * cannot succeed without its audit entry.
 */
import type { DB } from '../../api-gateway/src/db/db.ts';
import type { AuthUser } from '../../shared/src/index.ts';

export type AuditAction =
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'VIEW_INCIDENT'
  | 'VIEW_CLIP'
  | 'CONFIRM_INCIDENT'
  | 'DISMISS_INCIDENT'
  | 'EDIT_REPORT'
  | 'SUBMIT_REPORT'
  | 'APPROVE_REPORT'
  | 'TAG_STUDENT'
  | 'UNTAG_STUDENT'
  | 'NOTIFY_PARENT'
  | 'CLOSE_INCIDENT'
  | 'VIEW_NOTIFICATIONS'
  | 'VIEW_DASHBOARD'
  | 'VIEW_AUDIT_LOG'
  | 'MANAGE_SETTINGS'
  | 'ACCESS_DENIED'
  | 'RETENTION_DELETE';

export const SYSTEM_USER: AuthUser = { id: 0, username: 'system', name: 'System', role: 'ADMIN' };

export class AuditLog {
  constructor(private db: DB) {}

  record(user: AuthUser, action: AuditAction, target: string | null = null, detail: string | null = null, roleOverride?: string) {
    this.db
      .prepare('INSERT INTO audit_log (user_id, username, role, action, target, detail, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(user.id || null, user.username, roleOverride ?? (user === SYSTEM_USER ? 'SYSTEM' : user.role), action, target, detail, Date.now());
  }

  /** Like record(), but skips repeats of the same user/action/target inside the window (live UI refreshes). */
  recordOnce(user: AuthUser, action: AuditAction, target: string, windowMs = 60_000) {
    const recent = this.db
      .prepare('SELECT 1 FROM audit_log WHERE username = ? AND action = ? AND target = ? AND at > ? LIMIT 1')
      .get(user.username, action, target, Date.now() - windowMs);
    if (!recent) this.record(user, action, target);
  }

  list(limit = 200, action?: string) {
    const sql = `SELECT * FROM audit_log ${action ? 'WHERE action = ?' : ''} ORDER BY id DESC LIMIT ?`;
    return this.db.prepare(sql).all(...(action ? [action, limit] : [limit]));
  }
}
