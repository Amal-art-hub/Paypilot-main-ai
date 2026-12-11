import mongoose, { Schema, type Document } from 'mongoose';

export interface CompanyDocument extends Document {
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<CompanyDocument>(
  {
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

export const Company = mongoose.model<CompanyDocument>('Company', companySchema);
