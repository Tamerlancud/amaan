import { Router } from 'express';
import bcrypt from 'bcryptjs';
import type { DB } from '../db/db.ts';
import { signToken, authenticate } from './jwt.ts';
import type { AuditLog } from '../../../audit-log/src/index.ts';
import type { AuthUser, Role } from '../../../shared/src/index.ts';
import { ROLE_PERMISSIONS } from '../../../shared/src/index.ts';

export function loginRoutes(db: DB, audit: AuditLog): Router {
  const r = Router();

  r.post('/login', (req, res) => {
    const { username, password } = req.body ?? {};
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username ?? '')) as
      | { id: number; username: string; name: string; role: Role; password_hash: string }
      | undefined;
    if (!row || !bcrypt.compareSync(String(password ?? ''), row.password_hash)) {
      audit.record({ id: 0, username: String(username ?? '?'), name: '', role: 'PARENT' }, 'LOGIN_FAILED', null, null, 'ANONYMOUS');
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    const user: AuthUser = { id: row.id, username: row.username, name: row.name, role: row.role };
    audit.record(user, 'LOGIN');
    res.json({ token: signToken(user), user, permissions: ROLE_PERMISSIONS[user.role] });
  });

  r.get('/me', authenticate, (req, res) => {
    res.json({ user: req.user, permissions: ROLE_PERMISSIONS[req.user!.role] });
  });

  return r;
}
