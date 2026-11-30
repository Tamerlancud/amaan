/**
 * Report service: when an incident is CONFIRMED it drafts a report from a template,
 * then publishes REPORT_DRAFTED (incident-service moves the incident to REPORT_DRAFTED).
 */
import { TOPICS, type EventType } from '../../shared/src/index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import type { IncidentService } from '../../incident-service/src/index.ts';
import { draftReport } from './drafter.ts';

interface ReportRow {
  incident_id: number;
  body: string;
  author_id: number | null;
  drafted_at: number;
  updated_at: number;
  submitted_at: number | null;
  approved_by: number | null;
  approved_at: number | null;
}

export class ReportService {
  constructor(private ctx: ServiceContext, private incidents: IncidentService) {}

  start() {
    this.ctx.bus.subscribe<{ incidentId: number; to: string }>(TOPICS.INCIDENT_STATE_CHANGED, (msg) => {
      if (msg.to === 'CONFIRMED') this.createDraft(msg.incidentId);
    });
  }

  private createDraft(incidentId: number) {
    const row = this.incidents.repo.get(incidentId);
    const s = this.incidents.repo.summary(incidentId);
    const responder = this.ctx.db.prepare('SELECT name FROM users WHERE id = ?').get(row.resolved_by) as { name: string } | undefined;
    const body = draftReport({
      incidentId,
      type: row.type as EventType,
      zoneName: s.zoneName,
      cameraId: row.camera_id,
      confidence: row.confidence,
      detectedAt: row.detected_at,
      alertedAt: row.alerted_at,
      reviewedAt: row.reviewed_at,
      resolvedAt: row.resolved_at,
      responderName: responder?.name ?? 'staff',
      teacherNotes: row.teacher_notes,
    });
    const now = Date.now();
    this.ctx.db
      .prepare('INSERT OR REPLACE INTO reports (incident_id, body, author_id, drafted_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(incidentId, body, row.assigned_user_id, now, now);
    console.log(`[report-service] draft report created for incident #${incidentId}`);
    this.ctx.bus.publish(TOPICS.REPORT_DRAFTED, { incidentId });
  }

  get(incidentId: number) {
    const r = this.ctx.db.prepare('SELECT * FROM reports WHERE incident_id = ?').get(incidentId) as ReportRow | undefined;
    if (!r) return null;
    const name = (id: number | null) =>
      id ? ((this.ctx.db.prepare('SELECT name FROM users WHERE id = ?').get(id) as { name: string } | undefined)?.name ?? null) : null;
    return {
      body: r.body,
      authorId: r.author_id,
      authorName: name(r.author_id),
      draftedAt: r.drafted_at,
      updatedAt: r.updated_at,
      submittedAt: r.submitted_at,
      approvedAt: r.approved_at,
      approvedByName: name(r.approved_by),
    };
  }

  update(incidentId: number, body: string, submit: boolean) {
    this.ctx.db
      .prepare('UPDATE reports SET body = ?, updated_at = ?, submitted_at = COALESCE(submitted_at, ?) WHERE incident_id = ?')
      .run(body, Date.now(), submit ? Date.now() : null, incidentId);
  }

  isSubmitted(incidentId: number): boolean {
    return !!this.get(incidentId)?.submittedAt;
  }

  markApproved(incidentId: number, adminId: number) {
    this.ctx.db.prepare('UPDATE reports SET approved_by = ?, approved_at = ? WHERE incident_id = ?').run(adminId, Date.now(), incidentId);
  }
}
