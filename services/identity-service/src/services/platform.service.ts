import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import {
  ConflictError,
  NotFoundError,
  PLAN_MAX_EMPLOYEES,
  ValidationError,
  type CompanyPlan,
  type CompanyStatus,
  type OnboardCompanyInput,
  type OnboardingRequestStatus,
  type ReviewOnboardingRequestInput,
  type UpdateCompanyPlanInput,
  type UpdateCompanyStatusInput,
} from '@paypilot/shared';
import { Company, type CompanyDocument } from '../models/Company';
import { OnboardingRequest, type OnboardingRequestDocument } from '../models/OnboardingRequest';
import { User } from '../models/User';
import { enqueueCompanyOnboardingEmailJob } from '../queues/email.queue';
import { hashPassword } from '../utils/password';

export interface PlatformStatsDto {
  totalCompanies: number;
  activeCompanies: number;
  suspendedCompanies: number;
  totalPlatformUsers: number;
  pendingOnboardingRequests: number;
  planBreakdown: {
    STARTER: number;
    GROWTH: number;
    ENTERPRISE: number;
  };
}

export interface PlatformCompanyDto {
  id: string;
  name: string;
  officialEmail?: string;
  adminName?: string;
  adminEmail?: string;
  industry?: string;
  companySize?: string;
  businessPhone?: string;
  companyWebsite?: string;
  registrationNumber?: string;
  plan: CompanyPlan;
  maxEmployees: number;
  status: CompanyStatus;
  userCount: number;
  subscriptionExpiresAt?: string;
  createdAt: Date;
}

// generates a 12-char cryptographically secure temporary password
function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$!%&*';
  const all = upper + lower + digits + symbols;
  const bytes = randomBytes(12);

  const chars = [
    upper[bytes[0]! % upper.length],
    lower[bytes[1]! % lower.length],
    digits[bytes[2]! % digits.length],
    symbols[bytes[3]! % symbols.length],
  ];
  for (let i = 4; i < 12; i += 1) {
    chars.push(all[bytes[i]! % all.length]);
  }
  return chars.join('');
}

function toPlatformCompanyDto(
  doc: CompanyDocument,
  userCount: number,
  admin?: { name: string; email: string },
): PlatformCompanyDto {
  const plan: CompanyPlan = doc.plan || 'STARTER';
  return {
    id: String(doc._id),
    name: doc.name,
    officialEmail: doc.officialEmail || admin?.email || undefined,
    adminName: admin?.name || undefined,
    adminEmail: admin?.email || undefined,
    industry: doc.industry || undefined,
    companySize: doc.companySize || undefined,
    businessPhone: doc.businessPhone || undefined,
    companyWebsite: doc.companyWebsite || undefined,
    registrationNumber: doc.registrationNumber || undefined,
    plan,
    maxEmployees: doc.maxEmployees || PLAN_MAX_EMPLOYEES[plan],
    status: doc.status || 'ACTIVE',
    userCount,
    subscriptionExpiresAt: doc.subscriptionExpiresAt
      ? doc.subscriptionExpiresAt.toISOString()
      : undefined,
    createdAt: doc.createdAt,
  };
}

// aggregates live tenant, user, plan, and pending request counts for platform admin
export async function getPlatformStats(): Promise<PlatformStatsDto> {
  const [
    totalCompanies,
    suspendedCompanies,
    totalPlatformUsers,
    pendingOnboardingRequests,
    starterCount,
    growthCount,
    enterpriseCount,
  ] = await Promise.all([
    Company.countDocuments(),
    Company.countDocuments({ status: 'SUSPENDED' }),
    User.countDocuments({ role: { $ne: 'SUPER_ADMIN' } }),
    OnboardingRequest.countDocuments({ status: 'PENDING' }),
    Company.countDocuments({ plan: { $in: ['STARTER', null] } }),
    Company.countDocuments({ plan: 'GROWTH' }),
    Company.countDocuments({ plan: 'ENTERPRISE' }),
  ]);

  return {
    totalCompanies,
    activeCompanies: Math.max(0, totalCompanies - suspendedCompanies),
    suspendedCompanies,
    totalPlatformUsers,
    pendingOnboardingRequests,
    planBreakdown: {
      STARTER: starterCount,
      GROWTH: growthCount,
      ENTERPRISE: enterpriseCount,
    },
  };
}

// lists every onboarded company with its user count and primary company admin
export async function listPlatformCompanies(): Promise<PlatformCompanyDto[]> {
  const [companies, users] = await Promise.all([
    Company.find().sort({ createdAt: -1 }),
    User.find({ role: { $ne: 'SUPER_ADMIN' } }).select('companyId name email role'),
  ]);

  const userCountByCompany = new Map<string, number>();
  const adminByCompany = new Map<string, { name: string; email: string }>();

  for (const u of users) {
    if (!u.companyId) continue;
    const cid = String(u.companyId);
    userCountByCompany.set(cid, (userCountByCompany.get(cid) ?? 0) + 1);
    if (u.role === 'COMPANY_ADMIN' && !adminByCompany.has(cid)) {
      adminByCompany.set(cid, { name: u.name, email: u.email });
    }
  }

  return companies.map((c) => {
    const cid = String(c._id);
    return toPlatformCompanyDto(c, userCountByCompany.get(cid) ?? 0, adminByCompany.get(cid));
  });
}

// creates a new tenant workspace + company admin with temp password and queues onboarding email
export async function onboardCompanyByPlatform(input: OnboardCompanyInput): Promise<{
  message: string;
  company: PlatformCompanyDto;
}> {
  const existingUser = await User.findOne({ email: input.officialEmail });
  if (existingUser) {
    throw new ConflictError('An account with this official email is already registered');
  }

  const maxEmployees = PLAN_MAX_EMPLOYEES[input.plan];
  const subscriptionExpiresAt = new Date(Date.now() + input.subscriptionDays * 24 * 60 * 60 * 1000);

  const company = await Company.create({
    name: input.companyName,
    officialEmail: input.officialEmail,
    industry: input.industry || undefined,
    companySize: input.companySize || undefined,
    businessPhone: input.businessPhone || undefined,
    companyWebsite: input.companyWebsite || undefined,
    registrationNumber: input.registrationNumber || undefined,
    plan: input.plan,
    maxEmployees,
    status: 'ACTIVE',
    subscriptionExpiresAt,
  });

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const adminUser = await User.create({
    companyId: company._id,
    name: input.adminName,
    email: input.officialEmail,
    passwordHash,
    role: 'COMPANY_ADMIN',
    isVerified: true,
    isActive: true,
    mustChangePassword: true,
  });

  await enqueueCompanyOnboardingEmailJob({
    toEmail: adminUser.email,
    adminName: adminUser.name,
    companyName: company.name,
    plan: company.plan,
    temporaryPassword,
  });

  return {
    message: `Company "${company.name}" onboarded. Onboarding email with temporary password sent to ${adminUser.email}.`,
    company: toPlatformCompanyDto(company, 1, { name: adminUser.name, email: adminUser.email }),
  };
}

export interface PlatformOnboardingRequestDto {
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
  reviewedAt?: string;
  createdAt: Date;
}

function toOnboardingRequestDto(doc: OnboardingRequestDocument): PlatformOnboardingRequestDto {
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
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : undefined,
    createdAt: doc.createdAt,
  };
}

// returns all landing-page kyb onboarding requests sorted newest first
export async function listOnboardingRequests(): Promise<PlatformOnboardingRequestDto[]> {
  const docs = await OnboardingRequest.find().sort({ createdAt: -1 });
  return docs.map(toOnboardingRequestDto);
}

// approves (reusing onboardCompanyByPlatform) or rejects a pending kyb request
export async function reviewOnboardingRequest(
  requestId: string,
  reviewerId: string,
  input: ReviewOnboardingRequestInput,
): Promise<{
  message: string;
  request: PlatformOnboardingRequestDto;
  company?: PlatformCompanyDto;
}> {
  if (!mongoose.isValidObjectId(requestId)) {
    throw new ValidationError('Invalid onboarding request ID');
  }

  const doc = await OnboardingRequest.findById(requestId);
  if (!doc) {
    throw new NotFoundError('Onboarding request not found');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Onboarding request has already been reviewed');
  }

  if (input.action === 'REJECT') {
    doc.status = 'REJECTED';
    doc.rejectionReason = input.rejectionReason?.trim();
    doc.reviewNotes = input.reviewNotes?.trim() || undefined;
    doc.reviewedBy = new mongoose.Types.ObjectId(reviewerId);
    doc.reviewedAt = new Date();
    await doc.save();

    return {
      message: `Onboarding request for "${doc.companyName}" rejected.`,
      request: toOnboardingRequestDto(doc),
    };
  }

  const onboarded = await onboardCompanyByPlatform({
    companyName: doc.companyName,
    officialEmail: doc.officialEmail,
    adminName: doc.adminName,
    businessPhone: doc.businessPhone,
    industry: doc.industry,
    companySize: doc.companySize,
    companyWebsite: doc.companyWebsite,
    registrationNumber: doc.registrationNumber,
    plan: input.plan || doc.requestedPlan,
    subscriptionDays: input.subscriptionDays ?? 365,
  });

  doc.status = 'APPROVED';
  doc.reviewNotes = input.reviewNotes?.trim() || undefined;
  doc.reviewedBy = new mongoose.Types.ObjectId(reviewerId);
  doc.reviewedAt = new Date();
  doc.createdCompanyId = new mongoose.Types.ObjectId(onboarded.company.id);
  await doc.save();

  return {
    message: onboarded.message,
    request: toOnboardingRequestDto(doc),
    company: onboarded.company,
  };
}

// loads user count and primary admin metadata for a single company dto
async function buildCompanyDtoWithMeta(company: CompanyDocument): Promise<PlatformCompanyDto> {
  const [userCount, adminUser] = await Promise.all([
    User.countDocuments({ companyId: company._id, role: { $ne: 'SUPER_ADMIN' } }),
    User.findOne({ companyId: company._id, role: 'COMPANY_ADMIN' }).select('name email'),
  ]);
  return toPlatformCompanyDto(
    company,
    userCount,
    adminUser ? { name: adminUser.name, email: adminUser.email } : undefined,
  );
}

// suspends or reactivates a tenant workspace and revokes refresh sessions on suspend
export async function updateCompanyStatus(
  companyId: string,
  input: UpdateCompanyStatusInput,
): Promise<{ message: string; company: PlatformCompanyDto }> {
  if (!mongoose.isValidObjectId(companyId)) {
    throw new ValidationError('Invalid company ID');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    throw new NotFoundError('Company not found');
  }

  company.status = input.status;
  await company.save();

  if (input.status === 'SUSPENDED') {
    await User.updateMany({ companyId: company._id }, { $unset: { refreshTokenHash: 1 } });
  }

  return {
    message:
      input.status === 'SUSPENDED'
        ? `Company "${company.name}" has been suspended. Active sessions revoked.`
        : `Company "${company.name}" has been reactivated.`,
    company: await buildCompanyDtoWithMeta(company),
  };
}

// updates a company's subscription tier, seat cap, and optional validity window
export async function updateCompanyPlan(
  companyId: string,
  input: UpdateCompanyPlanInput,
): Promise<{ message: string; company: PlatformCompanyDto }> {
  if (!mongoose.isValidObjectId(companyId)) {
    throw new ValidationError('Invalid company ID');
  }

  const company = await Company.findById(companyId);
  if (!company) {
    throw new NotFoundError('Company not found');
  }

  company.plan = input.plan;
  company.maxEmployees = PLAN_MAX_EMPLOYEES[input.plan];
  if (input.subscriptionDays !== undefined) {
    company.subscriptionExpiresAt = new Date(
      Date.now() + input.subscriptionDays * 24 * 60 * 60 * 1000,
    );
  }
  await company.save();

  return {
    message: `Updated "${company.name}" to ${input.plan} plan (up to ${company.maxEmployees} seats).`,
    company: await buildCompanyDtoWithMeta(company),
  };
}
