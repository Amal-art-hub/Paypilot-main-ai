import {
  ConflictError,
  type CompanyPlan,
  type OnboardingRequestInput,
  type OnboardingRequestStatus,
} from '@paypilot/shared';
import { OnboardingRequest, type OnboardingRequestDocument } from '../models/OnboardingRequest';
import { User } from '../models/User';

export interface OnboardingRequestDto {
  id: string;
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
  createdCompanyId?: string;
  createdAt: Date;
}

function toOnboardingRequestDto(doc: OnboardingRequestDocument): OnboardingRequestDto {
  return {
    id: String(doc._id),
    companyName: doc.companyName,
    officialEmail: doc.officialEmail,
    adminName: doc.adminName,
    businessPhone: doc.businessPhone,
    industry: doc.industry || undefined,
    companySize: doc.companySize || undefined,
    companyWebsite: doc.companyWebsite || undefined,
    registrationNumber: doc.registrationNumber,
    requestedPlan: doc.requestedPlan,
    status: doc.status,
    reviewNotes: doc.reviewNotes || undefined,
    rejectionReason: doc.rejectionReason || undefined,
    createdCompanyId: doc.createdCompanyId ? String(doc.createdCompanyId) : undefined,
    createdAt: doc.createdAt,
  };
}

// stores a public kyb onboarding request awaiting platform admin review
export async function submitOnboardingRequest(input: OnboardingRequestInput): Promise<{
  message: string;
  request: OnboardingRequestDto;
}> {
  const existingUser = await User.findOne({ email: input.officialEmail });
  if (existingUser) {
    throw new ConflictError('An account with this official email is already registered');
  }

  const existingPending = await OnboardingRequest.findOne({
    officialEmail: input.officialEmail,
    status: 'PENDING',
  });
  if (existingPending) {
    throw new ConflictError(
      'An onboarding request for this official email is already pending review',
    );
  }

  const created = await OnboardingRequest.create({
    companyName: input.companyName,
    officialEmail: input.officialEmail,
    adminName: input.adminName,
    businessPhone: input.businessPhone,
    industry: input.industry || undefined,
    companySize: input.companySize || undefined,
    companyWebsite: input.companyWebsite || undefined,
    registrationNumber: input.registrationNumber,
    requestedPlan: input.requestedPlan,
    status: 'PENDING',
  });

  return {
    message:
      'Onboarding request submitted. Our Platform Admin will verify your organization details and send login credentials to your official email.',
    request: toOnboardingRequestDto(created),
  };
}
