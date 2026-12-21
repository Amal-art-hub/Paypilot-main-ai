import mongoose from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CreateLeaveTypeInput,
  type UpdateLeaveTypeInput,
} from '@paypilot/shared';
import { LeaveType, type LeaveTypeDocument } from '../models/LeaveType';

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
