import mongoose from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CreateDepartmentInput,
  type UpdateDepartmentInput,
} from '@paypilot/shared';
import { Department, type DepartmentDocument } from '../models/Department';
import { Employee } from '../models/Employee';

export interface DepartmentDto {
  id: string;
  companyId: string;
  name: string;
  code?: string;
  description?: string;
  employeeCount: number;
  createdAt: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toDto(doc: DepartmentDocument, employeeCount: number): DepartmentDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    name: doc.name,
    code: doc.code || undefined,
    description: doc.description || undefined,
    employeeCount,
    createdAt: doc.createdAt,
  };
}

export async function createDepartment(
  companyId: string,
  input: CreateDepartmentInput,
): Promise<DepartmentDto> {
  const existing = await Department.findOne({
    companyId,
    name: { $regex: `^${escapeRegex(input.name)}$`, $options: 'i' },
  });
  if (existing) {
    throw new ConflictError('A department with this name already exists in your company');
  }

  const department = await Department.create({
    companyId,
    name: input.name,
    code: input.code || undefined,
    description: input.description || undefined,
  });

  return toDto(department, 0);
}

export async function listDepartments(companyId: string): Promise<DepartmentDto[]> {
  const [departments, employees] = await Promise.all([
    Department.find({ companyId }).sort({ createdAt: -1 }),
    Employee.find({ companyId }).select('department departmentId status'),
  ]);

  const countByDeptId = new Map<string, number>();
  const countByDeptName = new Map<string, number>();

  for (const emp of employees) {
    if (emp.departmentId) {
      const idKey = String(emp.departmentId);
      countByDeptId.set(idKey, (countByDeptId.get(idKey) ?? 0) + 1);
    } else {
      const nameKey = emp.department.trim().toLowerCase();
      countByDeptName.set(nameKey, (countByDeptName.get(nameKey) ?? 0) + 1);
    }
  }

  return departments.map((dept) => {
    const idCount = countByDeptId.get(String(dept._id)) ?? 0;
    const nameCount = countByDeptName.get(dept.name.trim().toLowerCase()) ?? 0;
    return toDto(dept, idCount + nameCount);
  });
}

export async function updateDepartment(
  companyId: string,
  departmentId: string,
  input: UpdateDepartmentInput,
): Promise<DepartmentDto> {
  if (!mongoose.isValidObjectId(departmentId)) {
    throw new ValidationError('Invalid department ID');
  }

  const department = await Department.findOne({ _id: departmentId, companyId });
  if (!department) {
    throw new NotFoundError('Department not found');
  }

  const oldName = department.name;

  if (input.name && input.name.toLowerCase() !== oldName.toLowerCase()) {
    const duplicate = await Department.findOne({
      companyId,
      _id: { $ne: department._id },
      name: { $regex: `^${escapeRegex(input.name)}$`, $options: 'i' },
    });
    if (duplicate) {
      throw new ConflictError('Another department with this name already exists');
    }
    department.name = input.name;
  }

  if (input.code !== undefined) {
    department.code = input.code || undefined;
  }
  if (input.description !== undefined) {
    department.description = input.description || undefined;
  }

  await department.save();

  if (input.name && input.name !== oldName) {
    await Employee.updateMany(
      { companyId, department: oldName },
      { $set: { department: department.name } },
    );
  }

  const employeeCount = await Employee.countDocuments({ companyId, department: department.name });
  return toDto(department, employeeCount);
}

export async function deleteDepartment(
  companyId: string,
  departmentId: string,
): Promise<{ message: string }> {
  if (!mongoose.isValidObjectId(departmentId)) {
    throw new ValidationError('Invalid department ID');
  }

  const department = await Department.findOne({ _id: departmentId, companyId });
  if (!department) {
    throw new NotFoundError('Department not found');
  }

  const assignedCount = await Employee.countDocuments({
    companyId,
    status: { $ne: 'INACTIVE' },
    $or: [
      { departmentId: department._id },
      { department: { $regex: `^${escapeRegex(department.name)}$`, $options: 'i' } },
    ],
  });
  if (assignedCount > 0) {
    throw new ConflictError(
      `Cannot delete "${department.name}" because ${assignedCount} active employee(s) are assigned to it. Reassign or deactivate them first.`,
    );
  }

  await department.deleteOne();
  return { message: `Department "${department.name}" deleted successfully` };
}
