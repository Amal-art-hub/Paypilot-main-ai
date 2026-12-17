import mongoose, { Schema, type Document } from 'mongoose';

export interface DepartmentDocument extends Document {
  companyId: string;
  name: string;
  code?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<DepartmentDocument>(
  {
    companyId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true },
    description: { type: String, trim: true },
  },
  { timestamps: true },
);

departmentSchema.index({ companyId: 1, name: 1 }, { unique: true });

export const Department = mongoose.model<DepartmentDocument>('Department', departmentSchema);
