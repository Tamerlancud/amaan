import { Router } from 'express';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/src/index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import type { RequirePermission } from '../../api-gateway/src/auth/rbac.ts';
import type { IncidentService } from '../../incident-service/src/index.ts';
import type { ReportService } from './index.ts';

export function reportRoutes(ctx: ServiceContext, incidents: IncidentService, reports: ReportService, requirePermission: RequirePermission): Router {
  const r = Router();

  r.get('/reports/:id', requirePermission('VIEW_INCIDENTS'), (req, res) => {
    const id = Number(req.params.id);
    incidents.assertAccess(req.user!, id);
    const report = reports.get(id);
    if (!report) throw new NotFoundError('No report drafted yet');
    res.json(report);
  });

  /** Teachers may edit reports for their OWN incidents only; admins may edit any. */
  r.put('/reports/:id', requirePermission('EDIT_REPORT'), (req, res) => {
    const id = Number(req.params.id);
    const user = req.user!;
    const incident = incidents.repo.get(id);
    if (user.role === 'TEACHER' && incident.assigned_user_id !== user.id && incident.resolved_by !== user.id)
      throw new ForbiddenError('Teachers can only edit reports for their own incidents');
    if (incident.state !== 'REPORT_DRAFTED') throw new ConflictError(`Report can no longer be edited (state ${incident.state})`);
    if (!reports.get(id)) throw new NotFoundError('No report drafted yet');
    const body = String(req.body?.body ?? '');
    if (body.trim().length < 20) return res.status(400).json({ error: 'Report text is too short' });
    const submit = req.body?.submit === true;
    reports.update(id, body, submit);
    ctx.audit.record(user, submit ? 'SUBMIT_REPORT' : 'EDIT_REPORT', `incident #${id}`);
    incidents.broadcast(id);
    res.json(reports.get(id));
  });

  return r;
}
