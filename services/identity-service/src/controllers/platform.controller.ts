import type { NextFunction, Request, Response } from 'express';
import { onboardCompanySchema, ValidationError } from '@paypilot/shared';
import {
  getPlatformStats,
  listPlatformCompanies,
  onboardCompanyByPlatform,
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
