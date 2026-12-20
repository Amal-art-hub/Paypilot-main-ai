import mongoose, { Schema, type Document } from 'mongoose';
import type { SalaryRevisionStatus } from '@paypilot/shared';

export interface SalarySnapshotSchemaType {
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
}

export interface SalaryRevisionDocument extends Document {
  companyId: string;
  employeeId: string;
  previousSalary: SalarySnapshotSchemaType;
  proposedSalary: SalarySnapshotSchemaType;
  reason: string;
  effectiveDate: string;
  status: SalaryRevisionStatus;
  appliedToStructure: boolean;
  appliedAt?: Date;
  requestedBy: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewerComment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const salarySnapshotSubSchema = new Schema<SalarySnapshotSchemaType>(
  {
    basic: { type: Number, required: true, min: 0 },
    hra: { type: Number, required: true, min: 0 },
    allowances: { type: Number, required: true, min: 0 },
    deductions: { type: Number, required: true, min: 0 },
    grossSalary: { type: Number, required: true, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const salaryRevisionSchema = new Schema<SalaryRevisionDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true },
    previousSalary: { type: salarySnapshotSubSchema, required: true },
    proposedSalary: { type: salarySnapshotSubSchema, required: true },
    reason: { type: String, required: true, trim: true },
    effectiveDate: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
    appliedToStructure: { type: Boolean, default: false },
    appliedAt: { type: Date },
    requestedBy: { type: String, required: true },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
    reviewerComment: { type: String, trim: true },
  },
  { timestamps: true },
);

salaryRevisionSchema.index({ companyId: 1, employeeId: 1, createdAt: -1 });
salaryRevisionSchema.index({ companyId: 1, status: 1, effectiveDate: 1 });

export const SalaryRevision = mongoose.model<SalaryRevisionDocument>(
  'SalaryRevision',
  salaryRevisionSchema,
);
