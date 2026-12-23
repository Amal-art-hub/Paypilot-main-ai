import type { NextFunction, Response } from 'express';
import {
  approveLeaveRequestSchema,
  createLeaveRequestSchema,
  createLeaveTypeSchema,
  LEAVE_REQUEST_STATUSES,
  rejectLeaveRequestSchema,
  UnauthorizedError,
  updateLeaveTypeSchema,
  ValidationError,
  type LeaveRequestStatus,
} from '@paypilot/shared';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware';
import {
  applyForLeave,
  approveLeaveRequest,
  cancelLeaveRequest,
  createLeaveType,
  deleteLeaveType,
  getMyLeaveBalances,
  listLeaveRequests,
  listLeaveTypes,
  rejectLeaveRequest,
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

export async function getLeaveBalancesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const yearParam = typeof req.query.year === 'string' ? Number(req.query.year) : undefined;
    const year = yearParam && Number.isInteger(yearParam) ? yearParam : undefined;

    const balances = await getMyLeaveBalances(req.user.companyId, req.user.userId, year);
    res.status(200).json({ balances });
  } catch (err) {
    next(err);
  }
}

export async function applyForLeaveHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = createLeaveRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Invalid leave application', parsed.error.flatten());
    }

    const leaveRequest = await applyForLeave(req.user.companyId, req.user.userId, parsed.data);
    res.status(201).json({ leaveRequest });
  } catch (err) {
    next(err);
  }
}

export async function listLeaveRequestsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && (LEAVE_REQUEST_STATUSES as readonly string[]).includes(rawStatus)
        ? (rawStatus as LeaveRequestStatus)
        : undefined;
    const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;

    const leaveRequests = await listLeaveRequests(
      req.user.companyId,
      { userId: req.user.userId, role: req.user.role },
      { status, employeeId },
    );
    res.status(200).json({ leaveRequests });
  } catch (err) {
    next(err);
  }
}

export async function cancelLeaveRequestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const id = String(req.params.id ?? '');
    const leaveRequest = await cancelLeaveRequest(req.user.companyId, req.user.userId, id);
    res.status(200).json({ leaveRequest });
  } catch (err) {
    next(err);
  }
}

export async function approveLeaveRequestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = approveLeaveRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new ValidationError('Invalid approval data', parsed.error.flatten());
    }

    const id = String(req.params.id ?? '');
    const result = await approveLeaveRequest(req.user.companyId, id, parsed.data, req.user.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function rejectLeaveRequestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();

    const parsed = rejectLeaveRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new ValidationError('Invalid rejection data', parsed.error.flatten());
    }

    const id = String(req.params.id ?? '');
    const leaveRequest = await rejectLeaveRequest(
      req.user.companyId,
      id,
      parsed.data,
      req.user.userId,
    );
    res.status(200).json({ leaveRequest });
  } catch (err) {
    next(err);
  }
}
