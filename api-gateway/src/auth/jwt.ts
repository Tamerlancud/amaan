import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { config } from '../config.ts';
import type { AuthUser } from '../../../shared/src/index.ts';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, config.jwtSecret, { expiresIn: '8h' });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const { id, username, name, role } = jwt.verify(token, config.jwtSecret) as AuthUser;
    return { id, username, name, role };
  } catch {
    return null;
  }
}

/** 401 unless a valid Bearer token is present. */
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const user = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null;
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  req.user = user;
  next();
}
