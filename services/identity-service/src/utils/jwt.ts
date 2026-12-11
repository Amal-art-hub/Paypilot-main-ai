import jwt from 'jsonwebtoken';
import { UnauthorizedError, type AuthTokenPayload } from '@paypilot/shared';

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'paypilot-dev-secret';
}

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '1h' });
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (typeof decoded === 'string' || !decoded.userId || !decoded.companyId || !decoded.role) {
      throw new UnauthorizedError('Invalid token payload');
    }
    return {
      userId: String(decoded.userId),
      companyId: String(decoded.companyId),
      role: decoded.role,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      throw err;
    }
    throw new UnauthorizedError('Invalid or expired token');
  }
}
