import type { NextFunction, Response } from 'express';
import {
  createEmployeeSchema,
  recordAttendanceSchema,
  UnauthorizedError,
  updateEmployeeSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  createEmployee,
  deactivateEmployee,
  getEmployeeById,
  listAttendance,
  listEmployees,
  reactivateEmployee,
  getMyEmployeeProfile,
  recordAttendance,
  updateEmployee,
} from '../services/workforce.service';

export async function createEmployeeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid employee data', parsed.error.flatten());
    }

    const result = await createEmployee(req.user.companyId, parsed.data, req.headers.authorization);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listEmployeesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const departmentId =
      typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const employees = await listEmployees(req.user.companyId, { search, departmentId, status });
    res.status(200).json({ employees });
  } catch (err) {
    next(err);
  }
}

export async function getEmployeeByIdHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = String(req.params.id ?? '');
    const result = await getEmployeeById(req.user.companyId, employeeId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMyEmployeeProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const result = await getMyEmployeeProfile(req.user.companyId, req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateEmployeeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = updateEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid employee update data', parsed.error.flatten());
    }

    const employeeId = String(req.params.id ?? '');
    const employee = await updateEmployee(req.user.companyId, employeeId, parsed.data);
    res.status(200).json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function deactivateEmployeeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = String(req.params.id ?? '');
    const employee = await deactivateEmployee(req.user.companyId, employeeId);
    res.status(200).json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function reactivateEmployeeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = String(req.params.id ?? '');
    const employee = await reactivateEmployee(req.user.companyId, employeeId);
    res.status(200).json({ employee });
  } catch (err) {
    next(err);
  }
}

export async function recordAttendanceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = recordAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid attendance data', parsed.error.flatten());
    }

    const attendance = await recordAttendance(req.user.companyId, parsed.data);
    res.status(201).json({ attendance });
  } catch (err) {
    next(err);
  }
}

export async function listAttendanceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;

    const attendance = await listAttendance(req.user.companyId, { employeeId, month });
    res.status(200).json({ attendance });
  } catch (err) {
    next(err);
  }
}
