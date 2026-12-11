import { z } from 'zod';
import { ROLES } from './types';

export const roleSchema = z.enum(ROLES);

export const registerCompanySchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  adminName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
});
export type RegisterCompanyInput = z.infer<typeof registerCompanySchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;
