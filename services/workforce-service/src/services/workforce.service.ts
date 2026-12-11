import mongoose from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CreateEmployeeInput,
  type RecordAttendanceInput,
} from '@paypilot/shared';
import { Attendance } from '../models/Attendance';
import { Employee } from '../models/Employee';

export interface EmployeeDto {
  id: string;
  companyId: string;
  name: string;
  email: string;
  department: string;
  designation: string;
}

export interface AttendanceDto {
  id: string;
  companyId: string;
  employeeId: string;
  month: string;
  workingDays: number;
  presentDays: number;
  overtimeHours: number;
}

export async function createEmployee(
  companyId: string,
  input: CreateEmployeeInput,
): Promise<EmployeeDto> {
  const existing = await Employee.findOne({ companyId, email: input.email });
  if (existing) {
    throw new ConflictError('Employee with this email already exists in the company');
  }

  const employee = await Employee.create({ companyId, ...input });
  return {
    id: String(employee._id),
    companyId: employee.companyId,
    name: employee.name,
    email: employee.email,
    department: employee.department,
    designation: employee.designation,
  };
}

export async function listEmployees(companyId: string): Promise<EmployeeDto[]> {
  const docs = await Employee.find({ companyId }).sort({ createdAt: -1 });
  return docs.map((doc) => ({
    id: String(doc._id),
    companyId: doc.companyId,
    name: doc.name,
    email: doc.email,
    department: doc.department,
    designation: doc.designation,
  }));
}

export async function recordAttendance(
  companyId: string,
  input: RecordAttendanceInput,
): Promise<AttendanceDto> {
  if (!mongoose.isValidObjectId(input.employeeId)) {
    throw new ValidationError('Invalid employeeId');
  }

  const employee = await Employee.findOne({ _id: input.employeeId, companyId });
  if (!employee) {
    throw new NotFoundError('Employee not found in this company');
  }

  const existing = await Attendance.findOne({
    companyId,
    employeeId: employee._id,
    month: input.month,
  });
  if (existing) {
    throw new ConflictError('Attendance already recorded for this employee and month');
  }

  const record = await Attendance.create({
    companyId,
    employeeId: employee._id,
    month: input.month,
    workingDays: input.workingDays,
    presentDays: input.presentDays,
    overtimeHours: input.overtimeHours,
  });

  return {
    id: String(record._id),
    companyId: record.companyId,
    employeeId: String(record.employeeId),
    month: record.month,
    workingDays: record.workingDays,
    presentDays: record.presentDays,
    overtimeHours: record.overtimeHours,
  };
}

export async function listAttendance(
  companyId: string,
  filters: { employeeId?: string; month?: string },
): Promise<AttendanceDto[]> {
  const query: Record<string, unknown> = { companyId };
  if (filters.employeeId) {
    if (!mongoose.isValidObjectId(filters.employeeId)) {
      throw new ValidationError('Invalid employeeId');
    }
    query.employeeId = filters.employeeId;
  }
  if (filters.month) {
    query.month = filters.month;
  }

  const docs = await Attendance.find(query).sort({ month: -1 });
  return docs.map((doc) => ({
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: String(doc.employeeId),
    month: doc.month,
    workingDays: doc.workingDays,
    presentDays: doc.presentDays,
    overtimeHours: doc.overtimeHours,
  }));
}
