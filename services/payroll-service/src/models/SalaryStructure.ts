import mongoose, { Schema, type Document } from 'mongoose';

export interface SalaryStructureDocument extends Document {
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  effectiveFrom: string;
  createdAt: Date;
  updatedAt: Date;
}

const salaryStructureSchema = new Schema<SalaryStructureDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true },
    basic: { type: Number, required: true, min: 0 },
    hra: { type: Number, required: true, min: 0 },
    allowances: { type: Number, required: true, min: 0 },
    deductions: { type: Number, required: true, min: 0 },
    effectiveFrom: {
      type: String,
      required: true,
      default: () => new Date().toISOString().slice(0, 10),
    },
  },
  { timestamps: true },
);

salaryStructureSchema.index({ companyId: 1, employeeId: 1 }, { unique: true });

export const SalaryStructure = mongoose.model<SalaryStructureDocument>(
  'SalaryStructure',
  salaryStructureSchema,
);
