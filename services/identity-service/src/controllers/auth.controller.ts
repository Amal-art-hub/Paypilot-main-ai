import type { NextFunction, Request, Response } from 'express';
import {
  loginSchema,
  registerCompanySchema,
  resendOtpSchema,
  ValidationError,
  verifyOtpSchema,
} from '@paypilot/shared';
import {
  loginUser,
  registerCompany,
  resendEmailOtp,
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
