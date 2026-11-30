import type { DB } from '../../api-gateway/src/db/db.ts';
import type { DetectionEvent, IncidentStateName } from '../../shared/src/index.ts';
import { NotFoundError } from '../../shared/src/index.ts';
import { Incident } from './Incident.ts';
import { config } from '../../api-gateway/src/config.ts';

export interface IncidentRow {
  id: number;
  event_id: string | null;
  zone_id: string;
  camera_id: string;
  type: string;
  confidence: number;
  state: IncidentStateName;
  assigned_user_id: number | null;
  detected_at: number;
  alerted_at: number | null;
  reviewed_at: number | null;
  resolved_at: number | null;
  resolved_by: number | null;
  outcome: string | null;
  escalated_at: number | null;
  closed_at: number | null;
  teacher_notes: string;
}

/** Data-access layer for incidents (the incident-service owns these tables). */
export class IncidentRepository {
  constructor(private db: DB) {}

  get(id: number): IncidentRow {
    const row = this.db.prepare('SELECT * FROM incidents WHERE id = ?').get(id) as IncidentRow | undefined;
    if (!row) throw new NotFoundError(`Incident ${id} not found`);
    return row;
  }

  load(id: number): Incident {
    const row = this.get(id);
    return new Incident(row.id, row.state);
  }

  createFromEvent(e: DetectionEvent): number {
    const now = Date.now();
    const detectedAt = Date.parse(e.timestamp);
    return this.db.transaction(() => {
      this.db
        .prepare('INSERT OR IGNORE INTO events (id, camera_id, zone_id, type, confidence, detected_at, received_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(e.eventId, e.cameraId, e.zone, e.type, e.confidence, detectedAt, now);
      const r = this.db
        .prepare(`INSERT INTO incidents (event_id, zone_id, camera_id, type, confidence, state, detected_at)
                  VALUES (?, ?, ?, ?, ?, 'DETECTED', ?)`)
        .run(e.eventId, e.zone, e.cameraId, e.type, e.confidence, detectedAt);
      const id = Number(r.lastInsertRowid);
      this.addHistory(id, null, 'DETECTED', null);
      // The "clip" is a blurred placeholder reference only - no video is stored.
      this.db
        .prepare('INSERT INTO clips (incident_id, created_at, expires_at) VALUES (?, ?, ?)')
        .run(id, now, now + config.retentionDays * 86_400_000);
      return id;
    })();
  }

  update(id: number, fields: Partial<IncidentRow>) {
    const keys = Object.keys(fields);
    if (!keys.length) return;
    this.db.prepare(`UPDATE incidents SET ${keys.map((k) => `${k} = @${k}`).join(', ')} WHERE id = @id`).run({ ...fields, id });
  }

  addHistory(incidentId: number, from: string | null, to: string, userId: number | null) {
    this.db
      .prepare('INSERT INTO incident_history (incident_id, from_state, to_state, user_id, at) VALUES (?, ?, ?, ?, ?)')
      .run(incidentId, from, to, userId, Date.now());
  }

  addRecipient(incidentId: number, userId: number, reason: string) {
    this.db.prepare('INSERT OR IGNORE INTO incident_recipients (incident_id, user_id, reason) VALUES (?, ?, ?)').run(incidentId, userId, reason);
  }

  recipientIds(incidentId: number): number[] {
    return (this.db.prepare('SELECT user_id FROM incident_recipients WHERE incident_id = ?').all(incidentId) as { user_id: number }[]).map((r) => r.user_id);
  }

  isRecipient(incidentId: number, userId: number): boolean {
    return !!this.db.prepare('SELECT 1 FROM incident_recipients WHERE incident_id = ? AND user_id = ?').get(incidentId, userId);
  }

  /** Summary shape sent to the browser (list views and real-time pushes). */
  summary(id: number) {
    const row = this.get(id);
    const zone = this.db.prepare('SELECT name FROM zones WHERE id = ?').get(row.zone_id) as { name: string } | undefined;
    const assigned = row.assigned_user_id
      ? (this.db.prepare('SELECT name FROM users WHERE id = ?').get(row.assigned_user_id) as { name: string } | undefined)
      : undefined;
    return {
      id: row.id,
      zoneId: row.zone_id,
      zoneName: zone?.name ?? row.zone_id,
      cameraId: row.camera_id,
      type: row.type,
      confidence: row.confidence,
      state: row.state,
      allowedActions: new Incident(row.id, row.state).allowedActions(),
      assignedUserId: row.assigned_user_id,
      assignedName: assigned?.name ?? null,
      detectedAt: row.detected_at,
      alertedAt: row.alerted_at,
      reviewedAt: row.reviewed_at,
      resolvedAt: row.resolved_at,
      escalatedAt: row.escalated_at,
      outcome: row.outcome,
      teacherNotes: row.teacher_notes,
    };
  }

  list(filter: { userId?: number; open?: boolean }) {
    const where: string[] = [];
    const args: unknown[] = [];
    if (filter.userId !== undefined) {
      where.push('id IN (SELECT incident_id FROM incident_recipients WHERE user_id = ?)');
      args.push(filter.userId);
    }
    if (filter.open) where.push("state NOT IN ('CLOSED')");
    const rows = this.db
      .prepare(`SELECT id FROM incidents ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY detected_at DESC LIMIT 200`)
      .all(...args) as { id: number }[];
    return rows.map((r) => this.summary(r.id));
  }

  history(id: number) {
    return this.db
      .prepare(`SELECT h.from_state AS fromState, h.to_state AS toState, h.at, u.name AS userName
                FROM incident_history h LEFT JOIN users u ON u.id = h.user_id
                WHERE h.incident_id = ? ORDER BY h.id`)
      .all(id);
  }

  recipients(id: number) {
    return this.db
      .prepare(`SELECT u.id, u.name, u.role, r.reason FROM incident_recipients r JOIN users u ON u.id = r.user_id WHERE r.incident_id = ?`)
      .all(id);
  }

  students(id: number) {
    return this.db
      .prepare(`SELECT s.id, s.name, s.grade FROM incident_students i JOIN students s ON s.id = i.student_id WHERE i.incident_id = ?`)
      .all(id) as { id: number; name: string; grade: string }[];
  }

  clip(id: number) {
    return this.db.prepare('SELECT * FROM clips WHERE incident_id = ?').get(id) as
      | { id: number; created_at: number; expires_at: number }
      | undefined;
  }
}
