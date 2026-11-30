import { Router } from 'express';
import type { AuditLog } from './index.ts';
import type { RequirePermission } from '../../api-gateway/src/auth/rbac.ts';

export function auditRoutes(audit: AuditLog, requirePermission: RequirePermission): Router {
  const r = Router();
  r.get('/audit', requirePermission('VIEW_AUDIT_LOG'), (req, res) => {
    audit.record(req.user!, 'VIEW_AUDIT_LOG');
    const action = typeof req.query.action === 'string' && req.query.action ? req.query.action : undefined;
    res.json(audit.list(300, action));
  });
  return r;
}
