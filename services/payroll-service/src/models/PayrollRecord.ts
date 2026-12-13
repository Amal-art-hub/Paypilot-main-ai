import mongoose, { Schema, type Document } from 'mongoose';

export interface PayrollRecordDocument extends Document {
  companyId: string;
  employeeId: string;
  month: string;
  workingDays: number;
  presentDays: number;
  overtimeHours: number;
  proratedBasic: number;
  proratedHra: number;
  proratedAllowances: number;
  overtimePay: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
  status: 'DRAFT' | 'APPROVED';
  createdAt: Date;
  updatedAt: Date;
}

const payrollRecordSchema = new Schema<PayrollRecordDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true },
    month: { type: String, required: true, trim: true },
    workingDays: { type: Number, required: true, min: 1 },
    presentDays: { type: Number, required: true, min: 0 },
    overtimeHours: { type: Number, required: true, min: 0 },
    proratedBasic: { type: Number, required: true, min: 0 },
    proratedHra: { type: Number, required: true, min: 0 },
    proratedAllowances: { type: Number, required: true, min: 0 },
    overtimePay: { type: Number, required: true, min: 0 },
    grossSalary: { type: Number, required: true, min: 0 },
    deductions: { type: Number, required: true, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['DRAFT', 'APPROVED'], default: 'DRAFT' },
  },
  { timestamps: true },
);

payrollRecordSchema.index({ companyId: 1, employeeId: 1, month: 1 }, { unique: true });

export const PayrollRecord = mongoose.model<PayrollRecordDocument>(
  'PayrollRecord',
  payrollRecordSchema,
);
