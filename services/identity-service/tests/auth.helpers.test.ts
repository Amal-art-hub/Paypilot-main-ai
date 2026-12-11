import type { Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '@paypilot/shared';
import { hashPassword, comparePassword } from '../src/utils/password';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../src/middlewares/rbac.middleware';

describe('identity helpers & RBAC middleware', () => {
  describe('password utilities', () => {
    it('hashes a password and verifies matching vs wrong password', async () => {
      const hash = await hashPassword('Secret123!');

      expect(hash).not.toBe('Secret123!');
      await expect(comparePassword('Secret123!', hash)).resolves.toBe(true);
      await expect(comparePassword('WrongPass!', hash)).resolves.toBe(false);
    });
  });

  describe('JWT utilities', () => {
    it('signs and verifies a payload', () => {
      const token = signAccessToken({
        userId: 'user-1',
        companyId: 'comp-1',
        role: 'HR_MANAGER',
      });

      const decoded = verifyAccessToken(token);
      expect(decoded).toEqual({
        userId: 'user-1',
        companyId: 'comp-1',
        role: 'HR_MANAGER',
      });
    });

    it('throws UnauthorizedError on invalid token', () => {
      expect(() => verifyAccessToken('not-a-valid-token')).toThrow(UnauthorizedError);
    });
  });

  describe('RBAC middleware', () => {
    const res = {} as Response;

    it('attaches req.user when Bearer token is valid', () => {
      const token = signAccessToken({
        userId: 'u1',
        companyId: 'c1',
        role: 'COMPANY_ADMIN',
      });
      const req = { headers: { authorization: `Bearer ${token}` } } as AuthenticatedRequest;
      const next = jest.fn();

      requireAuth(req, res, next);

      expect(req.user).toEqual({ userId: 'u1', companyId: 'c1', role: 'COMPANY_ADMIN' });
      expect(next).toHaveBeenCalledWith();
    });

    it('passes UnauthorizedError to next() when Authorization header is missing', () => {
      const req = { headers: {} } as AuthenticatedRequest;
      const next = jest.fn();

      requireAuth(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('allows matching role and blocks unauthorized role with ForbiddenError', () => {
      const guard = requireRole('COMPANY_ADMIN', 'HR_MANAGER');

      const okReq = {
        user: { userId: 'u1', companyId: 'c1', role: 'HR_MANAGER' },
      } as AuthenticatedRequest;
      const okNext = jest.fn();
      guard(okReq, res, okNext);
      expect(okNext).toHaveBeenCalledWith();

      const badReq = {
        user: { userId: 'u2', companyId: 'c1', role: 'EMPLOYEE' },
      } as AuthenticatedRequest;
      const badNext = jest.fn();
      guard(badReq, res, badNext);
      expect(badNext).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });
  });
});
