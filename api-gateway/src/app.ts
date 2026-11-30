import express, { type NextFunction, type Request, type Response } from 'express';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/src/index.ts';
import type { ServiceContext } from './context.ts';
import { authenticate } from './auth/jwt.ts';
import { makeRequirePermission } from './auth/rbac.ts';
import { loginRoutes } from './auth/login.ts';
import { adminRoutes } from './adminRoutes.ts';
import { auditRoutes } from '../../audit-log/src/routes.ts';
import { incidentRoutes } from '../../incident-service/src/routes.ts';
import { reportRoutes } from '../../report-service/src/routes.ts';
import { notificationRoutes } from '../../notification-service/src/routes.ts';
import type { IncidentService } from '../../incident-service/src/index.ts';
import type { ReportService } from '../../report-service/src/index.ts';
import type { NotificationService } from '../../notification-service/src/index.ts';
import type { RetentionJob } from '../../retention-job/src/index.ts';

export function createApp(
  ctx: ServiceContext,
  s: { incidents: IncidentService; reports: ReportService; notifications: NotificationService; retention: RetentionJob },
) {
  const app = express();
  const requirePermission = makeRequirePermission(ctx.audit);
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', loginRoutes(ctx.db, ctx.audit));

  // Everything below requires a valid JWT. Each route then checks its own permission.
  const api = express.Router();
  api.use(authenticate);
  api.use(incidentRoutes(ctx, s.incidents, s.reports, requirePermission));
  api.use(reportRoutes(ctx, s.incidents, s.reports, requirePermission));
  api.use(notificationRoutes(ctx, s.notifications, requirePermission));
  api.use(auditRoutes(ctx.audit, requirePermission));
  api.use(adminRoutes(ctx, s.retention, requirePermission));
  app.use('/api', api);

  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ForbiddenError) {
      if (req.user) ctx.audit.record(req.user, 'ACCESS_DENIED', `${req.method} ${req.originalUrl}`, err.message);
      return res.status(403).json({ error: 'Forbidden', message: err.message });
    }
    if (err instanceof NotFoundError) return res.status(404).json({ error: 'Not found', message: err.message });
    if (err instanceof ConflictError) return res.status(409).json({ error: 'Conflict', message: err.message });
    console.error(err);
    res.status(500).json({ error: 'Internal error', message: err.message });
  });

  return app;
}
