import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  type EmployeeStatus,
  type EmploymentType,
} from '@paypilot/shared';

export interface EmployeeDocument extends Document {
  companyId: string;
  employeeCode: string;
  name: string;
  email: string;
  departmentId?: Types.ObjectId;
  department: string;
  designationId?: Types.ObjectId;
  designation: string;
  reportingManagerId?: Types.ObjectId;
  phone?: string;
  joiningDate?: Date;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  userId?: string;
  deactivatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const employeeSchema = new Schema<EmployeeDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeCode: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    department: { type: String, required: true, trim: true },
    designationId: { type: Schema.Types.ObjectId, ref: 'Designation' },
    designation: { type: String, required: true, trim: true },
    reportingManagerId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    phone: { type: String, trim: true },
    joiningDate: { type: Date },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: 'FULL_TIME' },
    status: { type: String, enum: EMPLOYEE_STATUSES, default: 'ACTIVE' },
    userId: { type: String, trim: true },
    deactivatedAt: { type: Date },
  },
  { timestamps: true },
);

employeeSchema.index({ companyId: 1, email: 1 }, { unique: true });
employeeSchema.index({ companyId: 1, departmentId: 1, status: 1 });
employeeSchema.index({ companyId: 1, designationId: 1 });
employeeSchema.index({ companyId: 1, reportingManagerId: 1 });

export const Employee = mongoose.model<EmployeeDocument>('Employee', employeeSchema);
