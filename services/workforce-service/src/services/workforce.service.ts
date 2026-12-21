import mongoose, { type Types } from 'mongoose';
import {
  ConflictError,
  EMPLOYEE_STATUSES,
  NotFoundError,
  ValidationError,
  type CreateEmployeeInput,
  type EmployeeStatus,
  type EmploymentType,
  type RecordAttendanceInput,
  type UpdateEmployeeInput,
} from '@paypilot/shared';
import { Attendance } from '../models/Attendance';
import { Department } from '../models/Department';
import { Designation } from '../models/Designation';
import { Employee, type EmployeeDocument } from '../models/Employee';

export type InviteStatus = 'NOT_REQUESTED' | 'SENT' | 'ALREADY_EXISTS' | 'FAILED';

export interface EmployeeDto {
  id: string;
  companyId: string;
  employeeCode: string;
  name: string;
  email: string;
  departmentId?: string;
  department: string;
  designationId?: string;
  designation: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  phone?: string;
  joiningDate?: string;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  userId?: string;
  createdAt?: Date;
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

function toEmployeeDto(doc: EmployeeDocument, reportingManagerName?: string): EmployeeDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeCode: doc.employeeCode,
    name: doc.name,
    email: doc.email,
    departmentId: doc.departmentId ? String(doc.departmentId) : undefined,
    department: doc.department,
    designationId: doc.designationId ? String(doc.designationId) : undefined,
    designation: doc.designation,
    reportingManagerId: doc.reportingManagerId ? String(doc.reportingManagerId) : undefined,
    reportingManagerName,
    phone: doc.phone || undefined,
    joiningDate: doc.joiningDate ? doc.joiningDate.toISOString().slice(0, 10) : undefined,
    employmentType: doc.employmentType,
    status: doc.status,
    userId: doc.userId || undefined,
    createdAt: doc.createdAt,
  };
}

async function generateEmployeeCode(companyId: string): Promise<string> {
  const count = await Employee.countDocuments({ companyId });
  return `EMP-${String(count + 1).padStart(3, '0')}`;
}

async function inviteEmployeeInIdentity(
  name: string,
  email: string,
  authHeader?: string,
): Promise<{ status: InviteStatus; userId?: string }> {
  if (!authHeader) return { status: 'FAILED' };

  const identityUrl = process.env.IDENTITY_SERVICE_URL || 'http://127.0.0.1:4001';
  try {
    const res = await fetch(`${identityUrl}/auth/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify({ name, email, role: 'EMPLOYEE' }),
    });

    if (res.status === 201) {
      const data = (await res.json()) as { user?: { id?: string } };
      return { status: 'SENT', userId: data.user?.id };
    }
    if (res.status === 409) {
      return { status: 'ALREADY_EXISTS' };
    }
    return { status: 'FAILED' };
  } catch {
    return { status: 'FAILED' };
  }
}

export async function createEmployee(
  companyId: string,
  input: CreateEmployeeInput,
  authHeader?: string,
): Promise<{ employee: EmployeeDto; inviteStatus: InviteStatus }> {
  const existing = await Employee.findOne({ companyId, email: input.email });
  if (existing) {
    throw new ConflictError('Employee with this email already exists in the company');
  }

  // 1. Department verify & sync
  let resolvedDepartmentId: Types.ObjectId | undefined;
  let resolvedDepartmentName = input.department?.trim() || '';

  if (input.departmentId) {
    if (!mongoose.isValidObjectId(input.departmentId)) {
      throw new ValidationError('Invalid departmentId');
    }
    const dept = await Department.findOne({ _id: input.departmentId, companyId });
    if (!dept) {
      throw new NotFoundError('Selected department not found in your company');
    }
    resolvedDepartmentId = dept._id;
    resolvedDepartmentName = dept.name;
  }

  // 1b. Designation verify & sync
  let resolvedDesignationId: Types.ObjectId | undefined;
  let resolvedDesignationTitle = input.designation?.trim() || '';

  if (input.designationId) {
    if (!mongoose.isValidObjectId(input.designationId)) {
      throw new ValidationError('Invalid designationId');
    }
    const desig = await Designation.findOne({ _id: input.designationId, companyId });
    if (!desig) {
      throw new NotFoundError('Selected designation not found in your company');
    }
    resolvedDesignationId = desig._id;
    resolvedDesignationTitle = desig.title;
  }

  // 2. Reporting Manager verify (same company + ACTIVE)
  let resolvedManagerId: Types.ObjectId | undefined;
  let reportingManagerName: string | undefined;

  if (input.reportingManagerId) {
    if (!mongoose.isValidObjectId(input.reportingManagerId)) {
      throw new ValidationError('Invalid reportingManagerId');
    }
    const manager = await Employee.findOne({ _id: input.reportingManagerId, companyId });
    if (!manager) {
      throw new NotFoundError('Selected reporting manager not found in your company');
    }
    if (manager.status === 'INACTIVE') {
      throw new ValidationError('Cannot assign an inactive employee as reporting manager');
    }
    resolvedManagerId = manager._id;
    reportingManagerName = manager.name;
  }

  const employeeCode = await generateEmployeeCode(companyId);

  const employee = await Employee.create({
    companyId,
    employeeCode,
    name: input.name,
    email: input.email,
    departmentId: resolvedDepartmentId,
    department: resolvedDepartmentName,
    designationId: resolvedDesignationId,
    designation: resolvedDesignationTitle,
    reportingManagerId: resolvedManagerId,
    phone: input.phone || undefined,
    joiningDate: input.joiningDate ? new Date(input.joiningDate) : undefined,
    employmentType: input.employmentType ?? 'FULL_TIME',
    status: input.status ?? 'ACTIVE',
  });

  // 3. Optional Identity Service Invitation
  let inviteStatus: InviteStatus = 'NOT_REQUESTED';
  if (input.sendInvite) {
    const inviteRes = await inviteEmployeeInIdentity(employee.name, employee.email, authHeader);
    inviteStatus = inviteRes.status;
    if (inviteRes.userId) {
      employee.userId = inviteRes.userId;
      await employee.save();
    }
  }

  return {
    employee: toEmployeeDto(employee, reportingManagerName),
    inviteStatus,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listEmployees(
  companyId: string,
  filters: { search?: string; departmentId?: string; status?: string } = {},
): Promise<EmployeeDto[]> {
  const conditions: Record<string, unknown>[] = [{ companyId }];

  if (filters.departmentId) {
    if (!mongoose.isValidObjectId(filters.departmentId)) {
      throw new ValidationError('Invalid departmentId filter');
    }
    const dept = await Department.findOne({ _id: filters.departmentId, companyId });
    if (!dept) {
      return [];
    }
    conditions.push({
      $or: [{ departmentId: dept._id }, { department: dept.name }],
    });
  }

  if (filters.status) {
    if (!EMPLOYEE_STATUSES.includes(filters.status as EmployeeStatus)) {
      throw new ValidationError('Invalid status filter');
    }
    conditions.push({ status: filters.status });
  }

  if (filters.search && filters.search.trim().length > 0) {
    const regex = new RegExp(escapeRegex(filters.search.trim()), 'i');
    conditions.push({
      $or: [{ name: regex }, { email: regex }, { employeeCode: regex }, { designation: regex }],
    });
  }

  const query = conditions.length === 1 ? conditions[0] : { $and: conditions };

  const [docs, allCompanyEmployees] = await Promise.all([
    Employee.find(query).sort({ createdAt: -1 }),
    Employee.find({ companyId }).select('name'),
  ]);

  const nameById = new Map(allCompanyEmployees.map((doc) => [String(doc._id), doc.name]));

  return docs.map((doc) =>
    toEmployeeDto(
      doc,
      doc.reportingManagerId ? nameById.get(String(doc.reportingManagerId)) : undefined,
    ),
  );
}

export interface RelatedEmployeeDto {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  status: EmployeeStatus;
}

export interface EmployeeProfileDto {
  employee: EmployeeDto;
  department: {
    id: string;
    name: string;
    code?: string;
    description?: string;
  } | null;
  reportingManager: RelatedEmployeeDto | null;
  directReports: RelatedEmployeeDto[];
}

function toRelatedDto(doc: EmployeeDocument): RelatedEmployeeDto {
  return {
    id: String(doc._id),
    employeeCode: doc.employeeCode,
    name: doc.name,
    email: doc.email,
    designation: doc.designation,
    department: doc.department,
    status: doc.status,
  };
}

export async function getEmployeeById(
  companyId: string,
  employeeId: string,
): Promise<EmployeeProfileDto> {
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ValidationError('Invalid employee ID');
  }

  const employee = await Employee.findOne({ _id: employeeId, companyId });
  if (!employee) {
    throw new NotFoundError('Employee not found in this company');
  }

  const [deptDoc, managerDoc, directReportDocs] = await Promise.all([
    employee.departmentId
      ? Department.findOne({ _id: employee.departmentId, companyId })
      : Department.findOne({ companyId, name: employee.department }),
    employee.reportingManagerId
      ? Employee.findOne({ _id: employee.reportingManagerId, companyId })
      : Promise.resolve(null),
    Employee.find({ companyId, reportingManagerId: employee._id }).sort({ name: 1 }),
  ]);

  return {
    employee: toEmployeeDto(employee, managerDoc?.name),
    department: deptDoc
      ? {
          id: String(deptDoc._id),
          name: deptDoc.name,
          code: deptDoc.code || undefined,
          description: deptDoc.description || undefined,
        }
      : null,
    reportingManager: managerDoc ? toRelatedDto(managerDoc) : null,
    directReports: directReportDocs.map(toRelatedDto),
  };
}

export async function getMyEmployeeProfile(
  companyId: string,
  userId: string,
): Promise<EmployeeProfileDto> {
  const employee = await Employee.findOne({ companyId, userId });
  if (!employee) {
    throw new NotFoundError(
      'No employee profile is linked to this login account. Please contact HR.',
    );
  }

  return getEmployeeById(companyId, String(employee._id));
}

export async function updateEmployee(
  companyId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
): Promise<EmployeeDto> {
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ValidationError('Invalid employee ID');
  }

  const employee = await Employee.findOne({ _id: employeeId, companyId });
  if (!employee) {
    throw new NotFoundError('Employee not found in this company');
  }

  // 1. Email മാറ്റിയാൽ duplicate ഉണ്ടോ എന്ന് check ചെയ്യുന്നു
  if (input.email && input.email !== employee.email) {
    const duplicate = await Employee.findOne({
      companyId,
      email: input.email,
      _id: { $ne: employee._id },
    });
    if (duplicate) {
      throw new ConflictError('Another employee with this email already exists');
    }
    employee.email = input.email;
  }

  // 2. Department മാറ്റിയാൽ verify ചെയ്ത് departmentId + department name sync ചെയ്യുന്നു
  if (input.departmentId) {
    if (!mongoose.isValidObjectId(input.departmentId)) {
      throw new ValidationError('Invalid departmentId');
    }
    const dept = await Department.findOne({ _id: input.departmentId, companyId });
    if (!dept) {
      throw new NotFoundError('Selected department not found in your company');
    }
    employee.departmentId = dept._id;
    employee.department = dept.name;
  } else if (input.department) {
    employee.department = input.department;
  }

  // 2b. Designation മാറ്റിയാൽ verify ചെയ്ത് designationId + designation title sync ചെയ്യുന്നു
  if (input.designationId) {
    if (!mongoose.isValidObjectId(input.designationId)) {
      throw new ValidationError('Invalid designationId');
    }
    const desig = await Designation.findOne({ _id: input.designationId, companyId });
    if (!desig) {
      throw new NotFoundError('Selected designation not found in your company');
    }
    employee.designationId = desig._id;
    employee.designation = desig.title;
  } else if (input.designation !== undefined) {
    employee.designation = input.designation;
  }

  // 3. Reporting Manager (3 Rules: Self-check, Same company, Active only)
  let managerName: string | undefined;
  if (input.reportingManagerId !== undefined) {
    if (input.reportingManagerId === '' || input.reportingManagerId === null) {
      employee.reportingManagerId = undefined;
    } else {
      if (!mongoose.isValidObjectId(input.reportingManagerId)) {
        throw new ValidationError('Invalid reportingManagerId');
      }
      if (input.reportingManagerId === String(employee._id)) {
        throw new ValidationError('An employee cannot be their own reporting manager');
      }
      const manager = await Employee.findOne({ _id: input.reportingManagerId, companyId });
      if (!manager) {
        throw new NotFoundError('Selected reporting manager not found in your company');
      }
      if (manager.status === 'INACTIVE') {
        throw new ValidationError('Cannot assign an inactive employee as reporting manager');
      }
      employee.reportingManagerId = manager._id;
      managerName = manager.name;
    }
  } else if (employee.reportingManagerId) {
    const existingMgr = await Employee.findOne({ _id: employee.reportingManagerId, companyId });
    managerName = existingMgr?.name;
  }

  // 4. മറ്റു Profile Fields update ചെയ്യുന്നു
  if (input.name !== undefined) employee.name = input.name;
  if (input.phone !== undefined) employee.phone = input.phone || undefined;
  if (input.joiningDate !== undefined) {
    employee.joiningDate = input.joiningDate ? new Date(input.joiningDate) : undefined;
  }
  if (input.employmentType !== undefined) employee.employmentType = input.employmentType;
  if (input.status !== undefined) {
    employee.status = input.status;
    employee.deactivatedAt = input.status === 'INACTIVE' ? new Date() : undefined;
  }

  await employee.save();
  return toEmployeeDto(employee, managerName);
}

export async function deactivateEmployee(
  companyId: string,
  employeeId: string,
): Promise<EmployeeDto> {
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ValidationError('Invalid employee ID');
  }

  const employee = await Employee.findOne({ _id: employeeId, companyId });
  if (!employee) {
    throw new NotFoundError('Employee not found in this company');
  }
  if (employee.status === 'INACTIVE') {
    throw new ConflictError('Employee is already inactive');
  }

  employee.status = 'INACTIVE';
  employee.deactivatedAt = new Date();
  await employee.save();

  const manager = employee.reportingManagerId
    ? await Employee.findOne({ _id: employee.reportingManagerId, companyId }).select('name')
    : null;

  return toEmployeeDto(employee, manager?.name);
}

export async function reactivateEmployee(
  companyId: string,
  employeeId: string,
): Promise<EmployeeDto> {
  if (!mongoose.isValidObjectId(employeeId)) {
    throw new ValidationError('Invalid employee ID');
  }

  const employee = await Employee.findOne({ _id: employeeId, companyId });
  if (!employee) {
    throw new NotFoundError('Employee not found in this company');
  }
  if (employee.status === 'ACTIVE') {
    throw new ConflictError('Employee is already active');
  }

  employee.status = 'ACTIVE';
  employee.deactivatedAt = undefined;
  await employee.save();

  const manager = employee.reportingManagerId
    ? await Employee.findOne({ _id: employee.reportingManagerId, companyId }).select('name')
    : null;

  return toEmployeeDto(employee, manager?.name);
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
