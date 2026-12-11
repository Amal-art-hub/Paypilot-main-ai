import {
  ConflictError,
  UnauthorizedError,
  type LoginInput,
  type RegisterCompanyInput,
  type Role,
} from '@paypilot/shared';
import { Company } from '../models/Company';
import { User } from '../models/User';
import { signAccessToken } from '../utils/jwt';
import { comparePassword, hashPassword } from '../utils/password';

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

export async function registerCompany(input: RegisterCompanyInput): Promise<AuthResult> {
  const existingUser = await User.findOne({ email: input.email });
  if (existingUser) {
    throw new ConflictError('Email is already registered');
  }

  const company = await Company.create({ name: input.companyName });
  const passwordHash = await hashPassword(input.password);

  const user = await User.create({
    companyId: company._id,
    name: input.adminName,
    email: input.email,
    passwordHash,
    role: 'COMPANY_ADMIN',
  });

  const userId = String(user._id);
  const companyId = String(company._id);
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

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isValid = await comparePassword(input.password, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Invalid email or password');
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
