import { Router } from 'express';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import type { RequirePermission } from '../../api-gateway/src/auth/rbac.ts';
import type { NotificationService } from './index.ts';

export function notificationRoutes(ctx: ServiceContext, notifications: NotificationService, requirePermission: RequirePermission): Router {
  const r = Router();

  r.get('/incidents/:id/notification-preview', requirePermission('NOTIFY_PARENT'), (req, res) => {
    res.json(notifications.preview(Number(req.params.id)));
  });

  r.post('/incidents/:id/notify', requirePermission('NOTIFY_PARENT'), (req, res) => {
    res.json(notifications.send(Number(req.params.id), req.user!, req.body?.message));
  });

  r.get('/parent/notifications', requirePermission('VIEW_OWN_CHILD_NOTIFICATIONS'), (req, res) => {
    ctx.audit.record(req.user!, 'VIEW_NOTIFICATIONS');
    res.json({ children: notifications.children(req.user!.id), notifications: notifications.forParent(req.user!.id) });
  });

  r.post('/parent/notifications/:id/read', requirePermission('VIEW_OWN_CHILD_NOTIFICATIONS'), (req, res) => {
    notifications.markRead(req.user!.id, Number(req.params.id));
    res.json({ ok: true });
  });

  return r;
}
