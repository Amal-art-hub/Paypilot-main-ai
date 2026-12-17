import type { NextFunction, Response } from 'express';
import {
  createDepartmentSchema,
  UnauthorizedError,
  updateDepartmentSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from '../services/department.service';

export async function createDepartmentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createDepartmentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid department data', parsed.error.flatten());
    }

    const department = await createDepartment(req.user.companyId, parsed.data);
    res.status(201).json({ department });
  } catch (err) {
    next(err);
  }
}

export async function listDepartmentsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const departments = await listDepartments(req.user.companyId);
    res.status(200).json({ departments });
  } catch (err) {
    next(err);
  }
}

export async function updateDepartmentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = updateDepartmentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid department update data', parsed.error.flatten());
    }

    const departmentId = String(req.params.id ?? '');
    const department = await updateDepartment(req.user.companyId, departmentId, parsed.data);
    res.status(200).json({ department });
  } catch (err) {
    next(err);
  }
}

export async function deleteDepartmentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const departmentId = String(req.params.id ?? '');
    const result = await deleteDepartment(req.user.companyId, departmentId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
