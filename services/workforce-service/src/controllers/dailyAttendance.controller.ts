import type { NextFunction, Response } from 'express';
import { UnauthorizedError } from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  checkInEmployee,
  checkOutEmployee,
  listDailyAttendance,
} from '../services/dailyAttendance.service';

export async function checkInHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const record = await checkInEmployee(req.user.companyId, req.user.userId);
    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
}

export async function checkOutHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const record = await checkOutEmployee(req.user.companyId, req.user.userId);
    res.status(200).json({ record });
  } catch (err) {
    next(err);
  }
}

export async function listDailyAttendanceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;

    const result = await listDailyAttendance(
      req.user.companyId,
      { userId: req.user.userId, role: req.user.role },
      { month, employeeId },
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
