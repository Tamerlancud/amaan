import type { Request, Response, NextFunction } from 'express';
import { hasPermission, type Permission } from '../../../shared/src/index.ts';
import type { AuditLog } from '../../../audit-log/src/index.ts';

/**
 * Express middleware: rejects the request with 403 unless the caller's role
 * holds the permission. Every denial is written to the audit log.
 */
export function makeRequirePermission(audit: AuditLog) {
  return (permission: Permission) => (req: Request, res: Response, next: NextFunction) => {
    const user = req.user!;
    if (hasPermission(user.role, permission)) return next();
    audit.record(user, 'ACCESS_DENIED', `${req.method} ${req.originalUrl}`, `missing permission ${permission}`);
    res.status(403).json({
      error: 'Forbidden',
      message: `Role ${user.role} does not have permission ${permission}. This attempt was written to the audit log.`,
      permission,
      role: user.role,
    });
  };
}

export type RequirePermission = ReturnType<typeof makeRequirePermission>;
