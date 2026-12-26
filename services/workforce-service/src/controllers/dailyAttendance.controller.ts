import type { NextFunction, Response } from 'express';
import { UnauthorizedError, ValidationError } from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { OVERTIME_STATUSES, type OvertimeStatus } from '../models/DailyAttendance';

import {
  checkInEmployee,
  checkOutEmployee,
  getMonthlyAttendanceReport,
  listDailyAttendance,
  reviewDailyOvertime,
  syncMonthlyAttendanceToPayroll,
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

    const note = req.body && typeof req.body.note === 'string' ? req.body.note : undefined;
    const record = await checkOutEmployee(req.user.companyId, req.user.userId, note);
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
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawOtStatus =
      typeof req.query.overtimeStatus === 'string' ? req.query.overtimeStatus : undefined;
    const overtimeStatus =
      rawOtStatus && (OVERTIME_STATUSES as readonly string[]).includes(rawOtStatus)
        ? (rawOtStatus as OvertimeStatus)
        : undefined;

    const rawPage = typeof req.query.page === 'string' ? Number(req.query.page) : undefined;
    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
    const page = rawPage && Number.isInteger(rawPage) && rawPage > 0 ? rawPage : undefined;
    const limit = rawLimit && Number.isInteger(rawLimit) && rawLimit > 0 ? rawLimit : undefined;

    const result = await listDailyAttendance(
      req.user.companyId,
      { userId: req.user.userId, role: req.user.role },
      { month, employeeId, search, overtimeStatus, page, limit },
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMonthlyAttendanceReportHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawPage = typeof req.query.page === 'string' ? Number(req.query.page) : undefined;
    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
    const page = rawPage && Number.isInteger(rawPage) && rawPage > 0 ? rawPage : undefined;
    const limit = rawLimit && Number.isInteger(rawLimit) && rawLimit > 0 ? rawLimit : undefined;

    const report = await getMonthlyAttendanceReport(req.user.companyId, month, {
      search,
      page,
      limit,
    });
    res.status(200).json(report);
  } catch (err) {
    next(err);
  }
}

export async function syncMonthlyAttendanceForPayrollHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const queryMonth = typeof req.query.month === 'string' ? req.query.month : undefined;
    const bodyMonth = req.body && typeof req.body.month === 'string' ? req.body.month : undefined;
    const result = await syncMonthlyAttendanceToPayroll(
      req.user.companyId,
      queryMonth || bodyMonth,
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function reviewOvertimeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const action = req.body?.action;
    if (action !== 'APPROVE' && action !== 'REJECT') {
      throw new ValidationError('Action must be APPROVE or REJECT');
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : undefined;

    const id = String(req.params.id ?? '');
    const record = await reviewDailyOvertime(
      req.user.companyId,
      id,
      { action, note },
      req.user.userId,
    );
    res.status(200).json({ record });
  } catch (err) {
    next(err);
  }
}
