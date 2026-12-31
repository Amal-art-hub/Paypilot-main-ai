import type { NextFunction, Request, Response } from 'express';
import { onboardingRequestSchema, ValidationError } from '@paypilot/shared';
import { submitOnboardingRequest } from '../services/onboarding.service';

export async function submitOnboardingRequestHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = onboardingRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMessage = parsed.error.issues[0]?.message || 'Invalid onboarding request data';
      throw new ValidationError(firstMessage, parsed.error.flatten());
    }

    const result = await submitOnboardingRequest(parsed.data);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
