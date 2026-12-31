import type { NextFunction, Request, Response } from 'express';
import {
  acceptInviteSchema,
  createUserSchema,
  ForbiddenError,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerCompanySchema,
  resendOtpSchema,
  resetPasswordSchema,
  UnauthorizedError,
  ValidationError,
  verifyOtpSchema,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/rbac.middleware';
import {
  acceptUserInvite,
  createCompanyUser,
  listCompanyUsers,
  loginUser,
  logoutUser,
  refreshAuthSession,
  registerCompany,
  requestPasswordReset,
  resendEmailOtp,
  resendUserInvite,
  resetPasswordWithOtp,
  verifyEmailOtp,
} from '../services/auth.service';

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = registerCompanySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid registration data', parsed.error.flatten());
    }

    const result = await registerCompany(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function verifyOtpHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid OTP format', parsed.error.flatten());
    }

    const result = await verifyEmailOtp(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function resendOtpHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = resendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid email', parsed.error.flatten());
    }

    const result = await resendEmailOtp(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid login data', parsed.error.flatten());
    }

    const result = await loginUser(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid email', parsed.error.flatten());
    }

    const result = await requestPasswordReset(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid password reset data', parsed.error.flatten());
    }

    const result = await resetPasswordWithOtp(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createCompanyUserHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid user data', parsed.error.flatten());
    }

    if (req.user.role === 'HR_MANAGER' && parsed.data.role !== 'EMPLOYEE') {
      throw new ForbiddenError('HR Managers can only invite EMPLOYEE accounts');
    }

    const user = await createCompanyUser(req.user.companyId, parsed.data);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function listCompanyUsersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const users = await listCompanyUsers(req.user.companyId);
    res.status(200).json({ users });
  } catch (err) {
    next(err);
  }
}

export async function acceptInviteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = acceptInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid invitation acceptance data', parsed.error.flatten());
    }

    const result = await acceptUserInvite(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function refreshTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = refreshTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid refresh token request', parsed.error.flatten());
    }

    const result = await refreshAuthSession(parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function resendUserInviteHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const targetUserId = String(req.params.id ?? '');
    const result = await resendUserInvite(req.user.companyId, targetUserId, req.user.role);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError();
    }

    const result = await logoutUser(req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
