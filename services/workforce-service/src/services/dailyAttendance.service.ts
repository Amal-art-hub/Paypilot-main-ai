import mongoose from 'mongoose';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type Role,
} from '@paypilot/shared';
import {
  DailyAttendance,
  type DailyAttendanceDocument,
  type DailyAttendanceStatus,
} from '../models/DailyAttendance';
import { Employee } from '../models/Employee';

export const SHIFT_START_HOUR = 9;
export const SHIFT_START_MINUTE = 30;
export const STANDARD_WORK_HOURS = 8;

export interface DailyAttendanceDto {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  date: string;
  checkInAt?: Date;
  checkOutAt?: Date;
  workingHours: number;
  lateMinutes: number;
  isLate: boolean;
  overtimeHours: number;
  status: DailyAttendanceStatus;
  leaveRequestId?: string;
  note?: string;
}

export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateLateArrival(checkInAt: Date): { isLate: boolean; lateMinutes: number } {
  const checkInTotalMinutes = checkInAt.getHours() * 60 + checkInAt.getMinutes();
  const shiftStartTotalMinutes = SHIFT_START_HOUR * 60 + SHIFT_START_MINUTE;
  const lateMinutes = Math.max(0, checkInTotalMinutes - shiftStartTotalMinutes);
  return {
    isLate: lateMinutes > 0,
    lateMinutes,
  };
}

export function calculateWorkAndOvertime(
  checkInAt: Date,
  checkOutAt: Date,
): { workingHours: number; overtimeHours: number } {
  const diffMs = Math.max(0, checkOutAt.getTime() - checkInAt.getTime());
  const workingHours = Number((diffMs / (1000 * 60 * 60)).toFixed(2));
  const overtimeHours = Number(Math.max(0, workingHours - STANDARD_WORK_HOURS).toFixed(2));
  return { workingHours, overtimeHours };
}

function toDailyAttendanceDto(
  doc: DailyAttendanceDocument,
  empMeta?: { name: string; employeeCode: string },
): DailyAttendanceDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: String(doc.employeeId),
    employeeName: empMeta?.name,
    employeeCode: empMeta?.employeeCode,
    date: doc.date,
    checkInAt: doc.checkInAt,
    checkOutAt: doc.checkOutAt,
    workingHours: doc.workingHours,
    lateMinutes: doc.lateMinutes,
    isLate: doc.isLate,
    overtimeHours: doc.overtimeHours,
    status: doc.status,
    leaveRequestId: doc.leaveRequestId ? String(doc.leaveRequestId) : undefined,
    note: doc.note,
  };
}

async function resolveActiveEmployee(companyId: string, userId: string) {
  const employee = await Employee.findOne({ companyId, userId });
  if (!employee) {
    throw new NotFoundError('No employee profile is linked to this login account.');
  }
  if (employee.status === 'INACTIVE') {
    throw new ForbiddenError('Inactive employees cannot record attendance.');
  }
  return employee;
}

export async function checkInEmployee(
  companyId: string,
  userId: string,
  customTime?: Date,
): Promise<DailyAttendanceDto> {
  const employee = await resolveActiveEmployee(companyId, userId);
  const now = customTime ?? new Date();
  const date = toLocalDateString(now);

  const existing = await DailyAttendance.findOne({
    companyId,
    employeeId: employee._id,
    date,
  });

  if (existing?.checkInAt) {
    throw new ConflictError('You have already checked in today.');
  }
  if (existing && (existing.status === 'ON_LEAVE' || existing.status === 'UNPAID_LEAVE')) {
    throw new ConflictError('You are on approved leave today and cannot check in.');
  }

  const { isLate, lateMinutes } = calculateLateArrival(now);

  const record = existing
    ? await DailyAttendance.findByIdAndUpdate(
        existing._id,
        {
          $set: {
            checkInAt: now,
            isLate,
            lateMinutes,
            status: 'PRESENT',
          },
        },
        { new: true },
      )
    : await DailyAttendance.create({
        companyId,
        employeeId: employee._id,
        date,
        checkInAt: now,
        workingHours: 0,
        lateMinutes,
        isLate,
        overtimeHours: 0,
        status: 'PRESENT',
      });

  if (!record) {
    throw new NotFoundError('Failed to record check-in');
  }

  return toDailyAttendanceDto(record, {
    name: employee.name,
    employeeCode: employee.employeeCode,
  });
}

export async function checkOutEmployee(
  companyId: string,
  userId: string,
  customTime?: Date,
): Promise<DailyAttendanceDto> {
  const employee = await resolveActiveEmployee(companyId, userId);
  const now = customTime ?? new Date();
  const date = toLocalDateString(now);

  const record = await DailyAttendance.findOne({
    companyId,
    employeeId: employee._id,
    date,
  });

  if (!record || !record.checkInAt) {
    throw new NotFoundError('No check-in found for today. Please check in first.');
  }
  if (record.checkOutAt) {
    throw new ConflictError('You have already checked out today.');
  }

  const { workingHours, overtimeHours } = calculateWorkAndOvertime(record.checkInAt, now);

  record.checkOutAt = now;
  record.workingHours = workingHours;
  record.overtimeHours = overtimeHours;
  await record.save();

  return toDailyAttendanceDto(record, {
    name: employee.name,
    employeeCode: employee.employeeCode,
  });
}

export async function listDailyAttendance(
  companyId: string,
  requester: { userId: string; role: Role },
  filters?: { month?: string; employeeId?: string },
): Promise<{ records: DailyAttendanceDto[]; todayRecord: DailyAttendanceDto | null }> {
  const query: Record<string, unknown> = { companyId };
  let selfEmployeeId: mongoose.Types.ObjectId | null = null;

  if (requester.role === 'EMPLOYEE') {
    const employee = await Employee.findOne({ companyId, userId: requester.userId });
    if (!employee) {
      throw new NotFoundError('No employee profile is linked to this login account.');
    }
    selfEmployeeId = employee._id;
    query.employeeId = employee._id;
  } else if (filters?.employeeId) {
    if (!mongoose.isValidObjectId(filters.employeeId)) {
      throw new ValidationError('Invalid employeeId filter');
    }
    query.employeeId = new mongoose.Types.ObjectId(filters.employeeId);
  }

  if (filters?.month) {
    if (!/^\d{4}-\d{2}$/.test(filters.month)) {
      throw new ValidationError('Month must be in YYYY-MM format');
    }
    query.date = { $regex: `^${filters.month}-` };
  }

  const today = toLocalDateString(new Date());

  const [docs, employees, todayDoc] = await Promise.all([
    DailyAttendance.find(query).sort({ date: -1, createdAt: -1 }),
    Employee.find({ companyId }).select('name employeeCode'),
    selfEmployeeId
      ? DailyAttendance.findOne({ companyId, employeeId: selfEmployeeId, date: today })
      : Promise.resolve(null),
  ]);

  const empMap = new Map(
    employees.map((e) => [String(e._id), { name: e.name, employeeCode: e.employeeCode }]),
  );

  return {
    records: docs.map((doc) => toDailyAttendanceDto(doc, empMap.get(String(doc.employeeId)))),
    todayRecord: todayDoc
      ? toDailyAttendanceDto(todayDoc, empMap.get(String(todayDoc.employeeId)))
      : null,
  };
}
