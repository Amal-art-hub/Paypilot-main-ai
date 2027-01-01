import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type AcceptInviteInput,
  type CreateUserInput,
  type ForgotPasswordInput,
  type LoginInput,
  type RefreshTokenInput,
  type RegisterCompanyInput,
  type ResendOtpInput,
  type ResetPasswordInput,
  type Role,
  type VerifyOtpInput,
} from '@paypilot/shared';
import { Company } from '../models/Company';
import { User, type UserDocument } from '../models/User';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { sendOtpEmail, sendPasswordResetOtpEmail } from '../utils/mailer';
import { enqueueInviteEmailJob } from '../queues/email.queue';
import { generateOtpCode } from '../utils/otp';
import { comparePassword, hashPassword } from '../utils/password';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_TTL_SECONDS = OTP_TTL_MS / 1000;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface AuthResult {
  token: string;
  refreshToken: string;
  user: {
    id: string;
    companyId: string;
    name: string;
    email: string;
    role: Role;
  };
}

async function issueAuthSession(user: UserDocument): Promise<AuthResult> {
  const userId = String(user._id);
  const companyId = user.companyId ? String(user.companyId) : 'PLATFORM';
  const payload = { userId, companyId, role: user.role };

  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  return {
    token,
    refreshToken,
    user: {
      id: userId,
      companyId,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export interface RegisterResult {
  message: string;
  email: string;
  expiresInSeconds: number;
}

export async function registerCompany(input: RegisterCompanyInput): Promise<RegisterResult> {
  const existingUser = await User.findOne({ email: input.email });
  if (existingUser) {
    throw new ConflictError('Email is already registered');
  }

  const company = await Company.create({
    name: input.companyName,
    industry: input.industry,
    companySize: input.companySize,
    businessPhone: input.businessPhone,
  });

  const passwordHash = await hashPassword(input.password);
  const otp = generateOtpCode();
  const otpHash = await hashPassword(otp);

  await User.create({
    companyId: company._id,
    name: input.adminName,
    email: input.email,
    passwordHash,
    role: 'COMPANY_ADMIN',
    isVerified: false,
    otpHash,
    otpExpiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  await sendOtpEmail(input.email, otp);

  return {
    message: 'Verification OTP sent to your email',
    email: input.email,
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

export async function verifyEmailOtp(input: VerifyOtpInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.isVerified) {
    throw new ConflictError('Account is already verified');
  }
  if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
    throw new ValidationError('OTP has expired. Please request a new one.');
  }

  const isOtpValid = await comparePassword(input.otp, user.otpHash);
  if (!isOtpValid) {
    throw new ValidationError('Invalid OTP code');
  }

  user.isVerified = true;
  user.otpHash = undefined;
  user.otpExpiresAt = undefined;

  return issueAuthSession(user);
}

export async function resendEmailOtp(
  input: ResendOtpInput,
): Promise<{ message: string; expiresInSeconds: number }> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.isVerified) {
    throw new ConflictError('Account is already verified');
  }

  const otp = generateOtpCode();
  user.otpHash = await hashPassword(otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  await user.save();

  await sendOtpEmail(user.email, otp);

  return {
    message: 'A new verification OTP has been sent',
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

// blocks disabled users and non-platform users belonging to a suspended company
async function assertCompanyAndUserActive(user: UserDocument): Promise<void> {
  if (user.isActive === false) {
    throw new ForbiddenError('Your account has been disabled. Please contact your company admin.');
  }

  if (user.role !== 'SUPER_ADMIN' && user.companyId) {
    const company = await Company.findById(user.companyId).select('status subscriptionExpiresAt');
    if (company?.status === 'SUSPENDED') {
      throw new ForbiddenError(
        'Your organization workspace is currently suspended. Please contact PayPilot support.',
      );
    }
    if (company?.subscriptionExpiresAt && company.subscriptionExpiresAt.getTime() < Date.now()) {
      throw new ForbiddenError(
        'Your organization subscription has expired. Please contact PayPilot to renew.',
      );
    }
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isValid = await comparePassword(input.password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (!user.isVerified) {
    throw new ForbiddenError('Please verify your email OTP before signing in');
  }

  await assertCompanyAndUserActive(user);

  return issueAuthSession(user);
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<{ message: string; expiresInSeconds: number }> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new NotFoundError('No account found with this email');
  }

  const otp = generateOtpCode();
  user.resetOtpHash = await hashPassword(otp);
  user.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  await user.save();

  await sendPasswordResetOtpEmail(user.email, otp);

  return {
    message: 'Password reset OTP sent to your email',
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

export async function resetPasswordWithOtp(
  input: ResetPasswordInput,
): Promise<{ message: string }> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new NotFoundError('No account found with this email');
  }

  if (
    !user.resetOtpHash ||
    !user.resetOtpExpiresAt ||
    user.resetOtpExpiresAt.getTime() < Date.now()
  ) {
    throw new ValidationError('Reset OTP has expired. Please request a new one.');
  }

  const isOtpValid = await comparePassword(input.otp, user.resetOtpHash);
  if (!isOtpValid) {
    throw new ValidationError('Invalid reset OTP code');
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.resetOtpHash = undefined;
  user.resetOtpExpiresAt = undefined;
  user.refreshTokenHash = undefined;
  user.isVerified = true;
  await user.save();

  return { message: 'Password reset successful. You can now sign in.' };
}

export interface ManagedUserItem {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: Role;
  isVerified: boolean;
  createdAt: Date;
}

export async function createCompanyUser(
  companyId: string,
  input: CreateUserInput,
): Promise<ManagedUserItem> {
  const existingUser = await User.findOne({ email: input.email });
  if (existingUser) {
    throw new ConflictError('Email is already registered');
  }

  const passwordHash = await hashPassword(randomBytes(24).toString('hex'));
  const inviteCode = generateOtpCode();
  const otpHash = await hashPassword(inviteCode);

  const user = await User.create({
    companyId,
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
    isVerified: false,
    otpHash,
    otpExpiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  await enqueueInviteEmailJob({
    toEmail: user.email,
    role: user.role,
    otpCode: inviteCode,
    invitedName: user.name,
  });

  return {
    id: String(user._id),
    companyId: String(user.companyId),
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  };
}

export async function acceptUserInvite(input: AcceptInviteInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new NotFoundError('No invitation found for this email');
  }
  if (user.isVerified) {
    throw new ConflictError('Account is already active. Please sign in.');
  }
  if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
    throw new ValidationError('Invitation code has expired. Please contact your admin.');
  }

  const isCodeValid = await comparePassword(input.otp, user.otpHash);
  if (!isCodeValid) {
    throw new ValidationError('Invalid invitation code');
  }

  await assertCompanyAndUserActive(user);

  user.passwordHash = await hashPassword(input.password);
  user.isVerified = true;
  user.otpHash = undefined;
  user.otpExpiresAt = undefined;

  return issueAuthSession(user);
}

export async function listCompanyUsers(companyId: string): Promise<ManagedUserItem[]> {
  const users = await User.find({ companyId }).sort({ createdAt: -1 });
  return users.map((user) => ({
    id: String(user._id),
    companyId: String(user.companyId),
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  }));
}

export async function refreshAuthSession(input: RefreshTokenInput): Promise<AuthResult> {
  const payload = verifyRefreshToken(input.refreshToken);
  const user = await User.findById(payload.userId);

  if (!user || !user.isVerified || !user.refreshTokenHash) {
    throw new UnauthorizedError('Invalid or revoked refresh token');
  }

  if (user.refreshTokenHash !== hashToken(input.refreshToken)) {
    throw new UnauthorizedError('Invalid or revoked refresh token');
  }

  await assertCompanyAndUserActive(user);

  // Rotate refresh token on every refresh for security
  return issueAuthSession(user);
}

export async function resendUserInvite(
  companyId: string,
  targetUserId: string,
  actorRole: Role,
): Promise<{ message: string; email: string }> {
  if (!mongoose.isValidObjectId(targetUserId)) {
    throw new ValidationError('Invalid user ID');
  }

  const user = await User.findOne({ _id: targetUserId, companyId });
  if (!user) {
    throw new NotFoundError('User not found');
  }

  if (actorRole === 'HR_MANAGER' && user.role !== 'EMPLOYEE') {
    throw new ForbiddenError('HR Managers can only resend invites for EMPLOYEE accounts');
  }

  if (user.isVerified) {
    throw new ConflictError('Account is already active.');
  }

  const inviteCode = generateOtpCode();
  user.otpHash = await hashPassword(inviteCode);
  user.otpExpiresAt = new Date(Date.now() + INVITE_TTL_MS);
  await user.save();

  await enqueueInviteEmailJob({
    toEmail: user.email,
    role: user.role,
    otpCode: inviteCode,
    invitedName: user.name,
  });

  return {
    message: `Invitation resent to ${user.email}`,
    email: user.email,
  };
}

export async function logoutUser(userId: string): Promise<{ message: string }> {
  await User.findByIdAndUpdate(userId, { $unset: { refreshTokenHash: 1 } });
  return { message: 'Logged out successfully' };
}
