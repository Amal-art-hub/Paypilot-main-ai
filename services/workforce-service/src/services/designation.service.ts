import mongoose from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CreateDesignationInput,
  type UpdateDesignationInput,
} from '@paypilot/shared';
import { Designation, type DesignationDocument } from '../models/Designation';
import { Employee } from '../models/Employee';

export interface DesignationDto {
  id: string;
  companyId: string;
  title: string;
  code?: string;
  level?: string;
  description?: string;
  employeeCount: number;
  createdAt: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toDto(doc: DesignationDocument, employeeCount: number): DesignationDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    title: doc.title,
    code: doc.code || undefined,
    level: doc.level || undefined,
    description: doc.description || undefined,
    employeeCount,
    createdAt: doc.createdAt,
  };
}

export async function createDesignation(
  companyId: string,
  input: CreateDesignationInput,
): Promise<DesignationDto> {
  const existing = await Designation.findOne({
    companyId,
    title: { $regex: `^${escapeRegex(input.title)}$`, $options: 'i' },
  });
  if (existing) {
    throw new ConflictError('A designation with this title already exists in your company');
  }

  const designation = await Designation.create({
    companyId,
    title: input.title,
    code: input.code || undefined,
    level: input.level || undefined,
    description: input.description || undefined,
  });

  return toDto(designation, 0);
}

export async function listDesignations(companyId: string): Promise<DesignationDto[]> {
  const [designations, employees] = await Promise.all([
    Designation.find({ companyId }).sort({ createdAt: -1 }),
    Employee.find({ companyId }).select('designation designationId'),
  ]);

  const countById = new Map<string, number>();
  const countByTitle = new Map<string, number>();

  for (const emp of employees) {
    if (emp.designationId) {
      const idKey = String(emp.designationId);
      countById.set(idKey, (countById.get(idKey) ?? 0) + 1);
    } else {
      const titleKey = emp.designation.trim().toLowerCase();
      countByTitle.set(titleKey, (countByTitle.get(titleKey) ?? 0) + 1);
    }
  }

  return designations.map((doc) => {
    const idCount = countById.get(String(doc._id)) ?? 0;
    const titleCount = countByTitle.get(doc.title.trim().toLowerCase()) ?? 0;
    return toDto(doc, idCount + titleCount);
  });
}

export async function updateDesignation(
  companyId: string,
  designationId: string,
  input: UpdateDesignationInput,
): Promise<DesignationDto> {
  if (!mongoose.isValidObjectId(designationId)) {
    throw new ValidationError('Invalid designation ID');
  }

  const designation = await Designation.findOne({ _id: designationId, companyId });
  if (!designation) {
    throw new NotFoundError('Designation not found');
  }

  const oldTitle = designation.title;

  if (input.title && input.title.toLowerCase() !== oldTitle.toLowerCase()) {
    const duplicate = await Designation.findOne({
      companyId,
      _id: { $ne: designation._id },
      title: { $regex: `^${escapeRegex(input.title)}$`, $options: 'i' },
    });
    if (duplicate) {
      throw new ConflictError('Another designation with this title already exists');
    }
    designation.title = input.title;
  }

  if (input.code !== undefined) {
    designation.code = input.code || undefined;
  }
  if (input.level !== undefined) {
    designation.level = input.level || undefined;
  }
  if (input.description !== undefined) {
    designation.description = input.description || undefined;
  }

  await designation.save();

  if (input.title && input.title !== oldTitle) {
    await Employee.updateMany(
      {
        companyId,
        $or: [{ designationId: designation._id }, { designation: oldTitle }],
      },
      { $set: { designation: designation.title } },
    );
  }

  const employeeCount = await Employee.countDocuments({
    companyId,
    $or: [{ designationId: designation._id }, { designation: designation.title }],
  });
  return toDto(designation, employeeCount);
}

export async function deleteDesignation(
  companyId: string,
  designationId: string,
): Promise<{ message: string }> {
  if (!mongoose.isValidObjectId(designationId)) {
    throw new ValidationError('Invalid designation ID');
  }

  const designation = await Designation.findOne({ _id: designationId, companyId });
  if (!designation) {
    throw new NotFoundError('Designation not found');
  }

  const assignedCount = await Employee.countDocuments({
    companyId,
    status: { $ne: 'INACTIVE' },
    $or: [
      { designationId: designation._id },
      { designation: { $regex: `^${escapeRegex(designation.title)}$`, $options: 'i' } },
    ],
  });
  if (assignedCount > 0) {
    throw new ConflictError(
      `Cannot delete "${designation.title}" because ${assignedCount} active employee(s) hold this designation. Reassign or deactivate them first.`,
    );
  }

  await designation.deleteOne();
  return { message: `Designation "${designation.title}" deleted successfully` };
}
