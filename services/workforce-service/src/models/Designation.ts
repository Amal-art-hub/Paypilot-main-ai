import mongoose, { Schema, type Document } from 'mongoose';

export interface DesignationDocument extends Document {
  companyId: string;
  title: string;
  code?: string;
  level?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const designationSchema = new Schema<DesignationDocument>(
  {
    companyId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    code: { type: String, trim: true, uppercase: true },
    level: { type: String, trim: true },
    description: { type: String, trim: true },
  },
  { timestamps: true },
);

designationSchema.index({ companyId: 1, title: 1 }, { unique: true });

export const Designation = mongoose.model<DesignationDocument>('Designation', designationSchema);
