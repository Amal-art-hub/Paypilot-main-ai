import type { NextFunction, Response } from 'express';
import {
  createSalaryRevisionSchema,
  generatePayrollSchema,
  SALARY_REVISION_STATUSES,
  UnauthorizedError,
  upsertSalaryStructureSchema,
  ValidationError,
  type SalaryRevisionStatus,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  createSalaryRevision,
  generatePayroll,
  getEmployeeSalaryWithHistory,
  listPayrollRecords,
  listSalaryRevisions,
  listSalaryStructures,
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

    const salaryStructure = await upsertSalaryStructure(
      req.user.companyId,
      parsed.data,
      req.user.userId,
    );
    res.status(200).json({ salaryStructure });
  } catch (err) {
    next(err);
  }
}

export async function listSalaryStructuresHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const salaryStructures = await listSalaryStructures(req.user.companyId);
    res.status(200).json({ salaryStructures });
  } catch (err) {
    next(err);
  }
}

export async function getEmployeeSalaryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = String(req.params.employeeId ?? '');
    const result = await getEmployeeSalaryWithHistory(req.user.companyId, employeeId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createSalaryRevisionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createSalaryRevisionSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid salary revision request', parsed.error.flatten());
    }

    const revision = await createSalaryRevision(req.user.companyId, parsed.data, req.user.userId);
    res.status(201).json({ revision });
  } catch (err) {
    next(err);
  }
}

export async function listSalaryRevisionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && (SALARY_REVISION_STATUSES as readonly string[]).includes(rawStatus)
        ? (rawStatus as SalaryRevisionStatus)
        : undefined;

    const revisions = await listSalaryRevisions(req.user.companyId, { employeeId, status });
    res.status(200).json({ revisions });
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
