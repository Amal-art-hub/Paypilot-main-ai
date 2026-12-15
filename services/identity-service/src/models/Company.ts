import mongoose, { Schema, type Document } from 'mongoose';

export interface CompanyDocument extends Document {
  name: string;
  industry?: string;
  companySize?: string;
  businessPhone?: string;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<CompanyDocument>(
  {
    name: { type: String, required: true, trim: true },
    industry: { type: String, trim: true },
    companySize: { type: String, trim: true },
    businessPhone: { type: String, trim: true },
  },
  { timestamps: true },
);

export const Company = mongoose.model<CompanyDocument>('Company', companySchema);
