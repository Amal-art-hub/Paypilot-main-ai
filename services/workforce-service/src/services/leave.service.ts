import mongoose, { type Types } from 'mongoose';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type ApproveLeaveRequestInput,
  type CreateLeaveRequestInput,
  type CreateLeaveTypeInput,
  type LeaveRequestStatus,
  type RejectLeaveRequestInput,
  type Role,
  type UpdateLeaveTypeInput,
} from '@paypilot/shared';
import { DailyAttendance } from '../models/DailyAttendance';
import { Employee } from '../models/Employee';
import { LeaveRequest, type LeaveRequestDocument } from '../models/LeaveRequest';
import { LeaveType, type LeaveTypeDocument } from '../models/LeaveType';
import { enqueueLeaveReviewedEmailJob } from '../queues/email.queue';

export interface LeaveTypeDto {
  id: string;
  companyId: string;
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  description?: string;
}

const DEFAULT_LEAVE_TYPES: CreateLeaveTypeInput[] = [
  {
    name: 'Casual Leave',
    code: 'CL',
    annualQuota: 12,
    isPaid: true,
    description: 'Short-notice personal or casual time off',
  },
  {
    name: 'Sick Leave',
    code: 'SL',
    annualQuota: 10,
    isPaid: true,
    description: 'Medical recovery and health appointments',
  },
  {
    name: 'Earned Leave',
    code: 'EL',
    annualQuota: 15,
    isPaid: true,
    description: 'Planned annual vacation leave',
  },
  {
    name: 'Unpaid Leave (LOP)',
    code: 'LOP',
    annualQuota: 0,
    isPaid: false,
    description: 'Loss of Pay leave deducted during monthly payroll',
  },
];

function toLeaveTypeDto(doc: LeaveTypeDocument): LeaveTypeDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    name: doc.name,
    code: doc.code,
    annualQuota: doc.annualQuota,
    isPaid: doc.isPaid,
    description: doc.description || undefined,
  };
}

export async function listLeaveTypes(companyId: string): Promise<LeaveTypeDto[]> {
  const docs = await LeaveType.find({ companyId }).sort({ isPaid: -1, name: 1 });
  return docs.map(toLeaveTypeDto);
}

export async function createLeaveType(
  companyId: string,
  input: CreateLeaveTypeInput,
): Promise<LeaveTypeDto> {
  const existing = await LeaveType.findOne({
    companyId,
    name: { $regex: `^${input.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new ConflictError(`Leave category "${input.name}" already exists`);
  }

  const doc = await LeaveType.create({
    companyId,
    name: input.name,
    code: input.code.toUpperCase(),
    annualQuota: input.isPaid ? input.annualQuota : 0,
    isPaid: input.isPaid,
    description: input.description || undefined,
  });

  return toLeaveTypeDto(doc);
}

export async function seedDefaultLeaveTypes(
  companyId: string,
): Promise<{ leaveTypes: LeaveTypeDto[]; createdCount: number }> {
  const existing = await LeaveType.find({ companyId }).select('name');
  const existingNames = new Set(existing.map((d) => d.name.toLowerCase()));

  const toInsert = DEFAULT_LEAVE_TYPES.filter(
    (item) => !existingNames.has(item.name.toLowerCase()),
  ).map((item) => ({
    companyId,
    name: item.name,
    code: item.code.toUpperCase(),
    annualQuota: item.isPaid ? item.annualQuota : 0,
    isPaid: item.isPaid,
    description: item.description,
  }));

  if (toInsert.length > 0) {
    await LeaveType.insertMany(toInsert);
  }

  const leaveTypes = await listLeaveTypes(companyId);
  return { leaveTypes, createdCount: toInsert.length };
}

export async function updateLeaveType(
  companyId: string,
  id: string,
  input: UpdateLeaveTypeInput,
): Promise<LeaveTypeDto> {
  if (!mongoose.isValidObjectId(id)) {
    throw new ValidationError('Invalid leave category ID');
  }

  const doc = await LeaveType.findOne({ _id: id, companyId });
  if (!doc) {
    throw new NotFoundError('Leave category not found');
  }

  if (input.name && input.name.toLowerCase() !== doc.name.toLowerCase()) {
    const dup = await LeaveType.findOne({
      companyId,
      _id: { $ne: doc._id },
      name: { $regex: `^${input.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (dup) {
      throw new ConflictError(`Leave category "${input.name}" already exists`);
    }
    doc.name = input.name;
  }

  if (input.code !== undefined) doc.code = input.code.toUpperCase();
  if (input.isPaid !== undefined) doc.isPaid = input.isPaid;
  if (input.annualQuota !== undefined) {
    doc.annualQuota = doc.isPaid ? input.annualQuota : 0;
  } else if (!doc.isPaid) {
    doc.annualQuota = 0;
  }
  if (input.description !== undefined) doc.description = input.description || undefined;

  await doc.save();
  return toLeaveTypeDto(doc);
}

export async function deleteLeaveType(companyId: string, id: string): Promise<void> {
  if (!mongoose.isValidObjectId(id)) {
    throw new ValidationError('Invalid leave category ID');
  }

  const deleted = await LeaveType.findOneAndDelete({ _id: id, companyId });
  if (!deleted) {
    throw new NotFoundError('Leave category not found');
  }
}

export interface LeaveBalanceDto {
  leaveTypeId: string;
  name: string;
  code: string;
  isPaid: boolean;
  annualQuota: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number | null;
}

export interface LeaveRequestDto {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  leaveTypeId: string;
  leaveTypeName: string;
  leaveTypeCode: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveRequestStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewerComment?: string;
  createdAt: Date;
}

export function calculateInclusiveDays(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const diffMs = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
  if (diffMs < 0) {
    throw new ValidationError('End date cannot be before start date');
  }
  return Math.round(diffMs / 86_400_000) + 1;
}

function toLeaveRequestDto(
  doc: LeaveRequestDocument,
  empMeta?: { name: string; employeeCode: string },
): LeaveRequestDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: String(doc.employeeId),
    employeeName: empMeta?.name,
    employeeCode: empMeta?.employeeCode,
    leaveTypeId: String(doc.leaveTypeId),
    leaveTypeName: doc.leaveTypeName,
    leaveTypeCode: doc.leaveTypeCode,
    isPaid: doc.isPaid,
    startDate: doc.startDate,
    endDate: doc.endDate,
    totalDays: doc.totalDays,
    reason: doc.reason,
    status: doc.status,
    reviewedBy: doc.reviewedBy,
    reviewedAt: doc.reviewedAt,
    reviewerComment: doc.reviewerComment,
    createdAt: doc.createdAt,
  };
}

async function resolveActiveEmployeeForLeave(companyId: string, userId: string) {
  const employee = await Employee.findOne({ companyId, userId });
  if (!employee) {
    throw new NotFoundError('No employee profile is linked to this login account.');
  }
  if (employee.status === 'INACTIVE') {
    throw new ForbiddenError('Inactive employees cannot apply for leave.');
  }
  return employee;
}

export async function getEmployeeLeaveBalances(
  companyId: string,
  employeeId: Types.ObjectId,
  year?: number,
): Promise<LeaveBalanceDto[]> {
  const targetYear = year ?? new Date().getFullYear();

  const [leaveTypes, requests] = await Promise.all([
    LeaveType.find({ companyId }).sort({ isPaid: -1, name: 1 }),
    LeaveRequest.find({
      companyId,
      employeeId,
      status: { $in: ['PENDING', 'APPROVED'] },
      startDate: { $regex: `^${targetYear}-` },
    }),
  ]);

  const usedMap = new Map<string, number>();
  const pendingMap = new Map<string, number>();

  for (const req of requests) {
    const typeKey = String(req.leaveTypeId);
    if (req.status === 'APPROVED') {
      usedMap.set(typeKey, (usedMap.get(typeKey) ?? 0) + req.totalDays);
    } else if (req.status === 'PENDING') {
      pendingMap.set(typeKey, (pendingMap.get(typeKey) ?? 0) + req.totalDays);
    }
  }

  return leaveTypes.map((lt) => {
    const id = String(lt._id);
    const usedDays = usedMap.get(id) ?? 0;
    const pendingDays = pendingMap.get(id) ?? 0;
    return {
      leaveTypeId: id,
      name: lt.name,
      code: lt.code,
      isPaid: lt.isPaid,
      annualQuota: lt.annualQuota,
      usedDays,
      pendingDays,
      remainingDays: lt.isPaid ? Math.max(0, lt.annualQuota - usedDays - pendingDays) : null,
    };
  });
}

export async function getMyLeaveBalances(
  companyId: string,
  userId: string,
  year?: number,
): Promise<LeaveBalanceDto[]> {
  const employee = await Employee.findOne({ companyId, userId });
  if (!employee) {
    throw new NotFoundError('No employee profile is linked to this login account.');
  }
  return getEmployeeLeaveBalances(companyId, employee._id, year);
}

export async function applyForLeave(
  companyId: string,
  userId: string,
  input: CreateLeaveRequestInput,
): Promise<LeaveRequestDto> {
  const employee = await resolveActiveEmployeeForLeave(companyId, userId);

  if (!mongoose.isValidObjectId(input.leaveTypeId)) {
    throw new ValidationError('Invalid leave category ID');
  }

  const leaveType = await LeaveType.findOne({ _id: input.leaveTypeId, companyId });
  if (!leaveType) {
    throw new NotFoundError('Leave category not found');
  }

  const totalDays = calculateInclusiveDays(input.startDate, input.endDate);

  // Overlapping date range check against existing PENDING or APPROVED requests
  const overlap = await LeaveRequest.findOne({
    companyId,
    employeeId: employee._id,
    status: { $in: ['PENDING', 'APPROVED'] },
    startDate: { $lte: input.endDate },
    endDate: { $gte: input.startDate },
  });
  if (overlap) {
    throw new ConflictError(
      `You already have a ${overlap.status.toLowerCase()} leave covering ${overlap.startDate} to ${overlap.endDate}.`,
    );
  }

  // Paid leave balance check
  if (leaveType.isPaid) {
    const reqYear = Number(input.startDate.slice(0, 4));
    const balances = await getEmployeeLeaveBalances(companyId, employee._id, reqYear);
    const currentBal = balances.find((b) => b.leaveTypeId === String(leaveType._id));
    const remaining = currentBal?.remainingDays ?? leaveType.annualQuota;

    if (totalDays > remaining) {
      throw new ValidationError(
        `Insufficient ${leaveType.name} balance. Available: ${remaining} day(s), requested: ${totalDays} day(s).`,
      );
    }
  }

  const doc = await LeaveRequest.create({
    companyId,
    employeeId: employee._id,
    leaveTypeId: leaveType._id,
    leaveTypeName: leaveType.name,
    leaveTypeCode: leaveType.code,
    isPaid: leaveType.isPaid,
    startDate: input.startDate,
    endDate: input.endDate,
    totalDays,
    reason: input.reason,
    status: 'PENDING',
  });

  return toLeaveRequestDto(doc, { name: employee.name, employeeCode: employee.employeeCode });
}

export async function listLeaveRequests(
  companyId: string,
  requester: { userId: string; role: Role },
  filters?: { status?: LeaveRequestStatus; employeeId?: string },
): Promise<LeaveRequestDto[]> {
  const query: Record<string, unknown> = { companyId };

  if (requester.role === 'EMPLOYEE') {
    const employee = await Employee.findOne({ companyId, userId: requester.userId });
    if (!employee) {
      throw new NotFoundError('No employee profile is linked to this login account.');
    }
    query.employeeId = employee._id;
  } else if (filters?.employeeId) {
    if (!mongoose.isValidObjectId(filters.employeeId)) {
      throw new ValidationError('Invalid employeeId filter');
    }
    query.employeeId = new mongoose.Types.ObjectId(filters.employeeId);
  }

  if (filters?.status) {
    query.status = filters.status;
  }

  const [docs, employees] = await Promise.all([
    LeaveRequest.find(query).sort({ createdAt: -1 }),
    Employee.find({ companyId }).select('name employeeCode'),
  ]);

  const empMap = new Map(
    employees.map((e) => [String(e._id), { name: e.name, employeeCode: e.employeeCode }]),
  );

  return docs.map((doc) => toLeaveRequestDto(doc, empMap.get(String(doc.employeeId))));
}

export async function cancelLeaveRequest(
  companyId: string,
  userId: string,
  leaveRequestId: string,
): Promise<LeaveRequestDto> {
  if (!mongoose.isValidObjectId(leaveRequestId)) {
    throw new ValidationError('Invalid leave request ID');
  }

  const employee = await Employee.findOne({ companyId, userId });
  if (!employee) {
    throw new NotFoundError('No employee profile is linked to this login account.');
  }

  const doc = await LeaveRequest.findOne({ _id: leaveRequestId, companyId });
  if (!doc) {
    throw new NotFoundError('Leave request not found');
  }

  if (String(doc.employeeId) !== String(employee._id)) {
    throw new ForbiddenError('You can only cancel your own leave requests');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Only pending leave requests can be cancelled');
  }

  doc.status = 'CANCELLED';
  await doc.save();

  return toLeaveRequestDto(doc, { name: employee.name, employeeCode: employee.employeeCode });
}

function expandDateRange(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);

  const dates: string[] = [];
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  while (cursor <= end) {
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cursor.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

export async function approveLeaveRequest(
  companyId: string,
  leaveRequestId: string,
  input: ApproveLeaveRequestInput,
  reviewerUserId: string,
): Promise<{ leaveRequest: LeaveRequestDto; syncedAttendanceDays: number }> {
  if (!mongoose.isValidObjectId(leaveRequestId)) {
    throw new ValidationError('Invalid leave request ID');
  }

  const doc = await LeaveRequest.findOne({ _id: leaveRequestId, companyId });
  if (!doc) {
    throw new NotFoundError('Leave request not found');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Only pending leave requests can be approved');
  }

  doc.status = 'APPROVED';
  doc.reviewedBy = reviewerUserId;
  doc.reviewedAt = new Date();
  doc.reviewerComment = input.comment || undefined;
  await doc.save();

  // Auto-Sync Approved Leave into DailyAttendance for every date in [startDate..endDate]
  const dates = expandDateRange(doc.startDate, doc.endDate);
  const attendanceStatus = doc.isPaid ? 'ON_LEAVE' : 'UNPAID_LEAVE';
  const attendanceNote = `${doc.leaveTypeName} (${doc.leaveTypeCode})`;

  for (const date of dates) {
    await DailyAttendance.findOneAndUpdate(
      { companyId, employeeId: doc.employeeId, date },
      {
        $set: {
          status: attendanceStatus,
          leaveRequestId: doc._id,
          note: attendanceNote,
          workingHours: 0,
          overtimeHours: 0,
          isLate: false,
          lateMinutes: 0,
        },
        $unset: { checkInAt: 1, checkOutAt: 1 },
      },
      { upsert: true, new: true },
    );
  }

  const employee = await Employee.findOne({ _id: doc.employeeId, companyId }).select(
    'name employeeCode email',
  );

  if (employee?.email) {
    void enqueueLeaveReviewedEmailJob({
      toEmail: employee.email,
      employeeName: employee.name,
      leaveTypeName: doc.leaveTypeName,
      startDate: doc.startDate,
      endDate: doc.endDate,
      totalDays: doc.totalDays,
      status: 'APPROVED',
      reviewerComment: doc.reviewerComment,
    });
  }

  return {
    leaveRequest: toLeaveRequestDto(
      doc,
      employee ? { name: employee.name, employeeCode: employee.employeeCode } : undefined,
    ),
    syncedAttendanceDays: dates.length,
  };
}

export async function rejectLeaveRequest(
  companyId: string,
  leaveRequestId: string,
  input: RejectLeaveRequestInput,
  reviewerUserId: string,
): Promise<LeaveRequestDto> {
  if (!mongoose.isValidObjectId(leaveRequestId)) {
    throw new ValidationError('Invalid leave request ID');
  }

  const doc = await LeaveRequest.findOne({ _id: leaveRequestId, companyId });
  if (!doc) {
    throw new NotFoundError('Leave request not found');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Only pending leave requests can be rejected');
  }

  doc.status = 'REJECTED';
  doc.reviewedBy = reviewerUserId;
  doc.reviewedAt = new Date();
  doc.reviewerComment = input.comment;
  await doc.save();

  const employee = await Employee.findOne({ _id: doc.employeeId, companyId }).select(
    'name employeeCode email',
  );

  if (employee?.email) {
    void enqueueLeaveReviewedEmailJob({
      toEmail: employee.email,
      employeeName: employee.name,
      leaveTypeName: doc.leaveTypeName,
      startDate: doc.startDate,
      endDate: doc.endDate,
      totalDays: doc.totalDays,
      status: 'REJECTED',
      reviewerComment: doc.reviewerComment,
    });
  }

  return toLeaveRequestDto(
    doc,
    employee ? { name: employee.name, employeeCode: employee.employeeCode } : undefined,
  );
}
