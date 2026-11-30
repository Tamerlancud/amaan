import { Router } from 'express';
import { ConflictError } from '../../shared/src/index.ts';
import type { IncidentService } from './index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import type { RequirePermission } from '../../api-gateway/src/auth/rbac.ts';
import type { ReportService } from '../../report-service/src/index.ts';
import { blurredPlaceholderSvg } from './clip.ts';
import { computeStats } from './stats.ts';

export function incidentRoutes(
  ctx: ServiceContext,
  incidents: IncidentService,
  reports: ReportService,
  requirePermission: RequirePermission,
): Router {
  const r = Router();
  const { repo } = incidents;
  const { audit, db } = ctx;
  const id = (p: unknown) => Number(p);

  r.get('/incidents', requirePermission('VIEW_INCIDENTS'), (req, res) => {
    const user = req.user!;
    res.json(repo.list({ userId: user.role === 'ADMIN' ? undefined : user.id, open: req.query.open === '1' }));
  });

  r.get('/incidents/:id', requirePermission('VIEW_INCIDENTS'), (req, res) => {
    const incidentId = id(req.params.id);
    incidents.assertAccess(req.user!, incidentId);
    audit.recordOnce(req.user!, 'VIEW_INCIDENT', `incident #${incidentId}`);
    const clip = repo.clip(incidentId);
    res.json({
      ...repo.summary(incidentId),
      history: repo.history(incidentId),
      recipients: repo.recipients(incidentId),
      students: repo.students(incidentId),
      report: reports.get(incidentId),
      clipAvailable: !!clip,
      clipExpiresAt: clip?.expires_at ?? null,
    });
  });

  /** Blurred placeholder "clip". Every view is audited; parents never reach this. */
  r.get('/incidents/:id/clip', requirePermission('VIEW_CLIP'), (req, res) => {
    const incidentId = id(req.params.id);
    incidents.assertAccess(req.user!, incidentId);
    const clip = repo.clip(incidentId);
    if (!clip) return res.status(410).json({ error: 'Clip deleted by the retention policy' });
    audit.record(req.user!, 'VIEW_CLIP', `incident #${incidentId}`);
    const row = repo.get(incidentId);
    const s = repo.summary(incidentId);
    res.type('image/svg+xml').send(blurredPlaceholderSvg({ cameraId: row.camera_id, zoneName: s.zoneName, type: row.type, detectedAt: row.detected_at }));
  });

  r.post('/incidents/:id/review', requirePermission('CONFIRM_INCIDENT'), (req, res) => {
    const incidentId = id(req.params.id);
    incidents.assertAccess(req.user!, incidentId);
    res.json(incidents.transition(incidentId, 'review', req.user!, { reviewed_at: Date.now() }));
  });

  r.post('/incidents/:id/confirm', requirePermission('CONFIRM_INCIDENT'), (req, res) => {
    const incidentId = id(req.params.id);
    const user = req.user!;
    incidents.assertAccess(user, incidentId);
    if (repo.get(incidentId).state === 'ALERTED') incidents.transition(incidentId, 'review', user, { reviewed_at: Date.now() });
    const out = incidents.transition(incidentId, 'confirm', user, {
      resolved_at: Date.now(),
      resolved_by: user.id,
      outcome: 'CONFIRMED',
      teacher_notes: String(req.body?.notes ?? ''),
      // whoever confirms owns the report (security cannot draft reports, so keep the teacher)
      ...(user.role === 'TEACHER' ? { assigned_user_id: user.id } : {}),
    });
    audit.record(user, 'CONFIRM_INCIDENT', `incident #${incidentId}`);
    res.json(out);
  });

  r.post('/incidents/:id/dismiss', requirePermission('CONFIRM_INCIDENT'), (req, res) => {
    const incidentId = id(req.params.id);
    const user = req.user!;
    incidents.assertAccess(user, incidentId);
    if (repo.get(incidentId).state === 'ALERTED') incidents.transition(incidentId, 'review', user, { reviewed_at: Date.now() });
    const out = incidents.transition(incidentId, 'dismiss', user, {
      resolved_at: Date.now(),
      resolved_by: user.id,
      outcome: 'DISMISSED',
      teacher_notes: String(req.body?.notes ?? ''),
    });
    audit.record(user, 'DISMISS_INCIDENT', `incident #${incidentId}`);
    res.json(out);
  });

  r.post('/incidents/:id/approve', requirePermission('APPROVE_REPORT'), (req, res) => {
    const incidentId = id(req.params.id);
    // The State pattern rejects approve() unless REPORT_DRAFTED; on top of that the report must be submitted.
    if (repo.get(incidentId).state === 'REPORT_DRAFTED' && !reports.isSubmitted(incidentId))
      throw new ConflictError('The report must be submitted by staff before it can be approved');
    const out = incidents.transition(incidentId, 'approve', req.user!);
    reports.markApproved(incidentId, req.user!.id);
    audit.record(req.user!, 'APPROVE_REPORT', `incident #${incidentId}`);
    res.json(out);
  });

  r.post('/incidents/:id/close', requirePermission('APPROVE_REPORT'), (req, res) => {
    const incidentId = id(req.params.id);
    const out = incidents.transition(incidentId, 'close', req.user!, { closed_at: Date.now() });
    audit.record(req.user!, 'CLOSE_INCIDENT', `incident #${incidentId}`);
    res.json(out);
  });

  // ---- Manual student tagging (admin only). There is NO automatic identification. ----
  r.get('/students', requirePermission('TAG_STUDENT'), (_req, res) => {
    res.json(db.prepare('SELECT id, name, grade FROM students ORDER BY name').all());
  });

  r.post('/incidents/:id/students', requirePermission('TAG_STUDENT'), (req, res) => {
    const incidentId = id(req.params.id);
    const state = repo.get(incidentId).state;
    if (!['CONFIRMED', 'REPORT_DRAFTED', 'APPROVED'].includes(state))
      throw new ConflictError(`Students can only be tagged on confirmed incidents (current state ${state})`);
    const studentId = Number(req.body?.studentId);
    const student = db.prepare('SELECT name FROM students WHERE id = ?').get(studentId) as { name: string } | undefined;
    if (!student) return res.status(400).json({ error: 'Unknown student' });
    db.prepare('INSERT OR IGNORE INTO incident_students (incident_id, student_id, tagged_by, tagged_at) VALUES (?, ?, ?, ?)')
      .run(incidentId, studentId, req.user!.id, Date.now());
    audit.record(req.user!, 'TAG_STUDENT', `incident #${incidentId}`, `student: ${student.name}`);
    res.json(repo.students(incidentId));
  });

  r.delete('/incidents/:id/students/:sid', requirePermission('TAG_STUDENT'), (req, res) => {
    const incidentId = id(req.params.id);
    if (repo.get(incidentId).state === 'PARENT_NOTIFIED' || repo.get(incidentId).state === 'CLOSED')
      throw new ConflictError('Parents were already notified; tags can no longer change');
    db.prepare('DELETE FROM incident_students WHERE incident_id = ? AND student_id = ?').run(incidentId, Number(req.params.sid));
    audit.record(req.user!, 'UNTAG_STUDENT', `incident #${incidentId}`, `student id ${req.params.sid}`);
    res.json(repo.students(incidentId));
  });

  r.get('/stats', requirePermission('VIEW_DASHBOARD'), (req, res) => {
    res.json(computeStats(db));
  });

  return r;
}
