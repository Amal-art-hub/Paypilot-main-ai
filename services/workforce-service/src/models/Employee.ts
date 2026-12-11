import mongoose, { Schema, type Document } from 'mongoose';

export interface EmployeeDocument extends Document {
  companyId: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  createdAt: Date;
  updatedAt: Date;
}

const employeeSchema = new Schema<EmployeeDocument>(
  {
    companyId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    department: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

employeeSchema.index({ companyId: 1, email: 1 }, { unique: true });

export const Employee = mongoose.model<EmployeeDocument>('Employee', employeeSchema);
