import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, type AuthTokenPayload } from '@paypilot/shared';

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'paypilot-dev-secret';
}

function getRefreshSecret(): string {
  return `${getJwtSecret()}:refresh`;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '15m' });
}

export function signRefreshToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getRefreshSecret(), { expiresIn: '7d', jwtid: randomUUID() });
}

function parseTokenPayload(decoded: string | jwt.JwtPayload): AuthTokenPayload {
  if (typeof decoded === 'string' || !decoded.userId || !decoded.companyId || !decoded.role) {
    throw new UnauthorizedError('Invalid token payload');
  }
  return {
    userId: String(decoded.userId),
    companyId: String(decoded.companyId),
    role: decoded.role,
  };
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  try {
    return parseTokenPayload(jwt.verify(token, getJwtSecret()));
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export function verifyRefreshToken(token: string): AuthTokenPayload {
  try {
    return parseTokenPayload(jwt.verify(token, getRefreshSecret()));
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}
