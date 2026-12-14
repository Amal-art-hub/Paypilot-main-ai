import type { NextFunction, Response } from 'express';
import {
  generatePayrollSchema,
  UnauthorizedError,
  upsertSalaryStructureSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  generatePayroll,
  listPayrollRecords,
  upsertSalaryStructure,
} from '../services/payroll.service';

export async function upsertSalaryStructureHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = upsertSalaryStructureSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid salary structure data', parsed.error.flatten());
    }

    const salaryStructure = await upsertSalaryStructure(req.user.companyId, parsed.data);
    res.status(200).json({ salaryStructure });
  } catch (err) {
    next(err);
  }
}

export async function generatePayrollHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = generatePayrollSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid payroll generation data', parsed.error.flatten());
    }

    const payroll = await generatePayroll(req.user.companyId, parsed.data);
    res.status(201).json({ payroll });
  } catch (err) {
    next(err);
  }
}

export async function listPayrollHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const payrolls = await listPayrollRecords(req.user.companyId, month);
    res.status(200).json({ payrolls });
  } catch (err) {
    next(err);
  }
}
