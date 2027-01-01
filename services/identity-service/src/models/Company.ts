import mongoose, { Schema, type Document } from 'mongoose';
import {
  COMPANY_PLANS,
  COMPANY_STATUSES,
  type CompanyPlan,
  type CompanyStatus,
} from '@paypilot/shared';

export interface CompanyDocument extends Document {
  name: string;
  officialEmail?: string;
  industry?: string;
  companySize?: string;
  businessPhone?: string;
  companyWebsite?: string;
  registrationNumber?: string;
  plan: CompanyPlan;
  maxEmployees: number;
  status: CompanyStatus;
  subscriptionExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<CompanyDocument>(
  {
    name: { type: String, required: true, trim: true },
    officialEmail: { type: String, lowercase: true, trim: true },
    industry: { type: String, trim: true },
    companySize: { type: String, trim: true },
    businessPhone: { type: String, trim: true },
    companyWebsite: { type: String, trim: true },
    registrationNumber: { type: String, trim: true },
    plan: { type: String, enum: COMPANY_PLANS, default: 'STARTER' },
    maxEmployees: { type: Number, default: 10 },
    status: { type: String, enum: COMPANY_STATUSES, default: 'ACTIVE', index: true },
    subscriptionExpiresAt: { type: Date },
  },
  { timestamps: true },
);

export const Company = mongoose.model<CompanyDocument>('Company', companySchema);
