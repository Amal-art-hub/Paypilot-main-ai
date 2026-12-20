import mongoose, { Schema, type Document } from 'mongoose';

export type SalaryHistorySource = 'INITIAL' | 'DIRECT_UPDATE' | 'REVISION';

export interface SalaryHistoryDocument extends Document {
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
  effectiveFrom: string;
  effectiveTo?: string;
  source: SalaryHistorySource;
  revisionId?: string;
  changedBy?: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const salaryHistorySchema = new Schema<SalaryHistoryDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true },
    basic: { type: Number, required: true, min: 0 },
    hra: { type: Number, required: true, min: 0 },
    allowances: { type: Number, required: true, min: 0 },
    deductions: { type: Number, required: true, min: 0 },
    grossSalary: { type: Number, required: true, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    effectiveFrom: { type: String, required: true },
    effectiveTo: { type: String },
    source: {
      type: String,
      enum: ['INITIAL', 'DIRECT_UPDATE', 'REVISION'],
      required: true,
    },
    revisionId: { type: String },
    changedBy: { type: String },
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

salaryHistorySchema.index({ companyId: 1, employeeId: 1, createdAt: -1 });

export const SalaryHistory = mongoose.model<SalaryHistoryDocument>(
  'SalaryHistory',
  salaryHistorySchema,
);
