import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  COMPANY_PLANS,
  ONBOARDING_REQUEST_STATUSES,
  type CompanyPlan,
  type OnboardingRequestStatus,
} from '@paypilot/shared';

export interface OnboardingRequestDocument extends Document {
  companyName: string;
  officialEmail: string;
  adminName: string;
  businessPhone: string;
  industry?: string;
  companySize?: string;
  companyWebsite?: string;
  registrationNumber: string;
  requestedPlan: CompanyPlan;
  status: OnboardingRequestStatus;
  reviewNotes?: string;
  rejectionReason?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdCompanyId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const onboardingRequestSchema = new Schema<OnboardingRequestDocument>(
  {
    companyName: { type: String, required: true, trim: true },
    officialEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    adminName: { type: String, required: true, trim: true },
    businessPhone: { type: String, required: true, trim: true },
    industry: { type: String, trim: true },
    companySize: { type: String, trim: true },
    companyWebsite: { type: String, trim: true },
    registrationNumber: { type: String, required: true, trim: true },
    requestedPlan: { type: String, enum: COMPANY_PLANS, default: 'GROWTH' },
    status: {
      type: String,
      enum: ONBOARDING_REQUEST_STATUSES,
      default: 'PENDING',
      index: true,
    },
    reviewNotes: { type: String, trim: true },
    rejectionReason: { type: String, trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    createdCompanyId: { type: Schema.Types.ObjectId, ref: 'Company' },
  },
  { timestamps: true },
);

export const OnboardingRequest = mongoose.model<OnboardingRequestDocument>(
  'OnboardingRequest',
  onboardingRequestSchema,
);
