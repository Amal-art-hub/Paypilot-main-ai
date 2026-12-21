import type { NextFunction, Response } from 'express';
import {
  createLeaveTypeSchema,
  UnauthorizedError,
  updateLeaveTypeSchema,
  ValidationError,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  createLeaveType,
  deleteLeaveType,
  listLeaveTypes,
  seedDefaultLeaveTypes,
  updateLeaveType,
} from '../services/leave.service';

export async function listLeaveTypesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const leaveTypes = await listLeaveTypes(req.user.companyId);
    res.status(200).json({ leaveTypes });
  } catch (err) {
    next(err);
  }
}

export async function createLeaveTypeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createLeaveTypeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid leave category data', parsed.error.flatten());
    }

    const leaveType = await createLeaveType(req.user.companyId, parsed.data);
    res.status(201).json({ leaveType });
  } catch (err) {
    next(err);
  }
}

export async function seedDefaultLeaveTypesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await seedDefaultLeaveTypes(req.user.companyId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateLeaveTypeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = updateLeaveTypeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid leave category update data', parsed.error.flatten());
    }

    const id = String(req.params.id ?? '');
    const leaveType = await updateLeaveType(req.user.companyId, id, parsed.data);
    res.status(200).json({ leaveType });
  } catch (err) {
    next(err);
  }
}

export async function deleteLeaveTypeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const id = String(req.params.id ?? '');
    await deleteLeaveType(req.user.companyId, id);
    res.status(200).json({ message: 'Leave category deleted successfully' });
  } catch (err) {
    next(err);
  }
}
