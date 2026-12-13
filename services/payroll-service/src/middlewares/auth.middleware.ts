import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  ForbiddenError,
  UnauthorizedError,
  type AuthTokenPayload,
  type Role,
} from '@paypilot/shared';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'paypilot-dev-secret';
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (typeof decoded === 'string' || !decoded.userId || !decoded.companyId || !decoded.role) {
      next(new UnauthorizedError('Invalid token payload'));
      return;
    }

    req.user = {
      userId: String(decoded.userId),
      companyId: String(decoded.companyId),
      role: decoded.role,
    };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }
    next();
  };
}
