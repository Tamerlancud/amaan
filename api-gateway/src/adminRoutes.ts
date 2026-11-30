/** Admin settings: zones (threshold strategy), cameras, duty roster, retention status. */
import { Router } from 'express';
import type { ServiceContext } from './context.ts';
import type { RequirePermission } from './auth/rbac.ts';
import type { RetentionJob } from '../../retention-job/src/index.ts';
import { STRATEGIES } from '../../alert-service/src/thresholds/zonePolicy.ts';

export function adminRoutes(ctx: ServiceContext, retention: RetentionJob, requirePermission: RequirePermission): Router {
  const r = Router();
  const { db, audit } = ctx;
  r.use('/admin', requirePermission('MANAGE_SETTINGS'));

  r.get('/admin/settings', (_req, res) => {
    res.json({
      strategies: Object.values(STRATEGIES).map((s) => ({ name: s.name, description: s.description })),
      zones: db.prepare('SELECT id, name, threshold_strategy AS thresholdStrategy FROM zones ORDER BY rowid').all(),
      cameras: db.prepare('SELECT c.id, c.label, z.name AS zoneName FROM cameras c JOIN zones z ON z.id = c.zone_id ORDER BY c.id').all(),
      roster: db
        .prepare(`SELECT d.id, d.zone_id AS zoneId, z.name AS zoneName, u.id AS userId, u.name AS userName, d.start_time AS startTime, d.end_time AS endTime
                  FROM duty_roster d JOIN zones z ON z.id = d.zone_id JOIN users u ON u.id = d.user_id ORDER BY z.rowid`)
        .all(),
      teachers: db.prepare("SELECT id, name FROM users WHERE role = 'TEACHER' ORDER BY name").all(),
      retention: retention.status,
    });
  });

  r.put('/admin/zones/:id', (req, res) => {
    const strategy = String(req.body?.thresholdStrategy ?? '');
    if (!STRATEGIES[strategy]) return res.status(400).json({ error: 'Unknown strategy' });
    db.prepare('UPDATE zones SET threshold_strategy = ? WHERE id = ?').run(strategy, req.params.id);
    audit.record(req.user!, 'MANAGE_SETTINGS', `zone ${req.params.id}`, `threshold strategy -> ${strategy}`);
    res.json({ ok: true });
  });

  /** Reassign the teacher on duty for a zone. */
  r.put('/admin/roster/:zoneId', (req, res) => {
    const userId = Number(req.body?.userId);
    const teacher = db.prepare("SELECT name FROM users WHERE id = ? AND role = 'TEACHER'").get(userId) as { name: string } | undefined;
    if (!teacher) return res.status(400).json({ error: 'Not a teacher' });
    db.prepare('UPDATE duty_roster SET user_id = ? WHERE zone_id = ?').run(userId, req.params.zoneId);
    audit.record(req.user!, 'MANAGE_SETTINGS', `roster ${req.params.zoneId}`, `on duty -> ${teacher.name}`);
    res.json({ ok: true });
  });

  r.post('/admin/retention/run', (req, res) => {
    retention.run();
    res.json(retention.status);
  });

  return r;
}
