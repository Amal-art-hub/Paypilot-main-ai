import type { NextFunction, Request, Response } from 'express';
import {
  onboardCompanySchema,
  reviewOnboardingRequestSchema,
  UnauthorizedError,
  updateCompanyPlanSchema,
  updateCompanyStatusSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/rbac.middleware';
import {
  getPlatformStats,
  listOnboardingRequests,
  listPlatformCompanies,
  onboardCompanyByPlatform,
  reviewOnboardingRequest,
  updateCompanyPlan,
  updateCompanyStatus,
} from '../services/platform.service';

export async function getPlatformStatsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const stats = await getPlatformStats();
    res.status(200).json(stats);
  } catch (err) {
    next(err);
  }
}

export async function listPlatformCompaniesHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const companies = await listPlatformCompanies();
    res.status(200).json({ companies });
  } catch (err) {
    next(err);
  }
}

export async function onboardCompanyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = onboardCompanySchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMessage = parsed.error.issues[0]?.message || 'Invalid company onboarding data';
      throw new ValidationError(firstMessage, parsed.error.flatten());
    }

    const result = await onboardCompanyByPlatform(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listOnboardingRequestsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const requests = await listOnboardingRequests();
    res.status(200).json({ requests });
  } catch (err) {
    next(err);
  }
}

export async function reviewOnboardingRequestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const parsed = reviewOnboardingRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMessage = parsed.error.issues[0]?.message || 'Invalid review request data';
      throw new ValidationError(firstMessage, parsed.error.flatten());
    }

    const requestId = String(req.params.id || '');
    const result = await reviewOnboardingRequest(requestId, req.user.userId, parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateCompanyStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCompanyStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMessage = parsed.error.issues[0]?.message || 'Invalid status update data';
      throw new ValidationError(firstMessage, parsed.error.flatten());
    }

    const companyId = String(req.params.id || '');
    const result = await updateCompanyStatus(companyId, parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateCompanyPlanHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCompanyPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMessage = parsed.error.issues[0]?.message || 'Invalid plan update data';
      throw new ValidationError(firstMessage, parsed.error.flatten());
    }

    const companyId = String(req.params.id || '');
    const result = await updateCompanyPlan(companyId, parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
