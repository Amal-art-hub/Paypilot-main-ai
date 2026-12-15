import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type LoginInput,
  type RegisterCompanyInput,
  type ResendOtpInput,
  type Role,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type VerifyOtpInput,
} from '@paypilot/shared';
import { Company } from '../models/Company';
import { User } from '../models/User';
import { signAccessToken } from '../utils/jwt';
import { sendOtpEmail, sendPasswordResetOtpEmail } from '../utils/mailer';
import { generateOtpCode } from '../utils/otp';
import { comparePassword, hashPassword } from '../utils/password';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_TTL_SECONDS = OTP_TTL_MS / 1000;

export interface AuthResult {
  token: string;
  user: {
    id: string;
    companyId: string;
    name: string;
    email: string;
    role: Role;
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
  await user.save();

  const userId = String(user._id);
  const companyId = String(user.companyId);
  const token = signAccessToken({ userId, companyId, role: user.role });

  return {
    token,
    user: {
      id: userId,
      companyId,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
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

  const userId = String(user._id);
  const companyId = String(user.companyId);
  const token = signAccessToken({ userId, companyId, role: user.role });

  return {
    token,
    user: {
      id: userId,
      companyId,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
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
  user.isVerified = true;
  await user.save();

  return { message: 'Password reset successful. You can now sign in.' };
}
