import { z } from 'zod';
import { COMPANY_PLANS, COMPANY_STATUSES, ROLES } from './types';

export const roleSchema = z.enum(ROLES);

export const registerCompanySchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  industry: z.string().trim().min(2).max(100).optional(),
  companySize: z.string().trim().min(1).max(50).optional(),
  businessPhone: z.string().trim().min(5).max(30).optional(),
  adminName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
});
export type RegisterCompanyInput = z.infer<typeof registerCompanySchema>;

export const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const resendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: z.string().min(8).max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE']),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const acceptInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Invite code must be a 6-digit code'),
  password: z.string().min(8).max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token is required'),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYEE_STATUSES = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const createEmployeeSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().toLowerCase().email('Enter a valid work email'),
    departmentId: z.string().trim().optional().or(z.literal('')),
    department: z.string().trim().min(2).max(100).optional().or(z.literal('')),
    designationId: z.string().trim().optional().or(z.literal('')),
    designation: z.string().trim().min(2).max(100).optional().or(z.literal('')),
    reportingManagerId: z.string().trim().optional().or(z.literal('')),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
    joiningDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining date must be YYYY-MM-DD')
      .optional()
      .or(z.literal('')),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional().default('FULL_TIME'),
    status: z.enum(EMPLOYEE_STATUSES).optional().default('ACTIVE'),
    sendInvite: z.boolean().optional().default(false),
  })
  .refine((data) => Boolean(data.departmentId || data.department), {
    message: 'Department is required',
    path: ['departmentId'],
  })
  .refine((data) => Boolean(data.designationId || data.designation), {
    message: 'Designation is required',
    path: ['designationId'],
  });
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const recordAttendanceSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'),
    workingDays: z.number().int().positive().max(31),
    presentDays: z.number().min(0).max(31),
    overtimeHours: z.number().min(0).max(300),
  })
  .refine((data) => data.presentDays <= data.workingDays, {
    message: 'presentDays cannot exceed workingDays',
    path: ['presentDays'],
  });
export type RecordAttendanceInput = z.infer<typeof recordAttendanceSchema>;

export const upsertSalaryStructureSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    basic: z.number().min(0),
    hra: z.number().min(0),
    allowances: z.number().min(0),
    deductions: z.number().min(0),
    effectiveFrom: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'effectiveFrom must be YYYY-MM-DD')
      .optional(),
  })
  .refine((data) => data.deductions <= data.basic + data.hra + data.allowances, {
    message: 'Deductions cannot exceed gross salary',
    path: ['deductions'],
  });
export type UpsertSalaryStructureInput = z.infer<typeof upsertSalaryStructureSchema>;

export const generatePayrollSchema = z.object({
  employeeId: z.string().trim().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'),
  workingDays: z.number().int().positive().max(31),
  presentDays: z.number().min(0).max(31),
  overtimeHours: z.number().min(0).max(300),
  overtimeRatePerHour: z.number().min(0).optional(),
});
export type GeneratePayrollInput = z.infer<typeof generatePayrollSchema>;

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(80),
  code: z.string().trim().max(20).optional().or(z.literal('')),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;

export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    code: z.string().trim().max(20).optional().or(z.literal('')),
    description: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

export const createDesignationSchema = z.object({
  title: z.string().trim().min(2, 'Designation title must be at least 2 characters').max(80),
  code: z.string().trim().max(20).optional().or(z.literal('')),
  level: z.string().trim().max(40).optional().or(z.literal('')),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});
export type CreateDesignationInput = z.infer<typeof createDesignationSchema>;

export const updateDesignationSchema = z
  .object({
    title: z.string().trim().min(2).max(80).optional(),
    code: z.string().trim().max(20).optional().or(z.literal('')),
    level: z.string().trim().max(40).optional().or(z.literal('')),
    description: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });
export type UpdateDesignationInput = z.infer<typeof updateDesignationSchema>;

export const updateEmployeeSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    departmentId: z.string().trim().optional(),
    department: z.string().trim().min(2).max(100).optional(),
    designationId: z.string().trim().optional(),
    designation: z.string().trim().min(2).max(100).optional(),
    reportingManagerId: z.string().trim().nullable().optional().or(z.literal('')),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
    joiningDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining date must be YYYY-MM-DD')
      .optional()
      .or(z.literal('')),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    status: z.enum(EMPLOYEE_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const SALARY_REVISION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type SalaryRevisionStatus = (typeof SALARY_REVISION_STATUSES)[number];

export const createSalaryRevisionSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    proposedBasic: z.number().min(0),
    proposedHra: z.number().min(0),
    proposedAllowances: z.number().min(0),
    proposedDeductions: z.number().min(0),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
    effectiveDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Effective date must be in YYYY-MM-DD format'),
  })
  .refine(
    (data) =>
      data.proposedDeductions <= data.proposedBasic + data.proposedHra + data.proposedAllowances,
    {
      message: 'Proposed deductions cannot exceed proposed gross salary',
      path: ['proposedDeductions'],
    },
  );
export type CreateSalaryRevisionInput = z.infer<typeof createSalaryRevisionSchema>;

export const approveSalaryRevisionSchema = z.object({
  comment: z.string().trim().max(500).optional().or(z.literal('')),
});
export type ApproveSalaryRevisionInput = z.infer<typeof approveSalaryRevisionSchema>;

export const rejectSalaryRevisionSchema = z.object({
  comment: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});
export type RejectSalaryRevisionInput = z.infer<typeof rejectSalaryRevisionSchema>;

export const createLeaveTypeSchema = z.object({
  name: z.string().trim().min(2, 'Leave category name must be at least 2 characters').max(80),
  code: z.string().trim().min(2, 'Code must be at least 2 characters').max(15),
  annualQuota: z.number().int().min(0).max(365),
  isPaid: z.boolean().default(true),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});
export type CreateLeaveTypeInput = z.infer<typeof createLeaveTypeSchema>;

export const updateLeaveTypeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    code: z.string().trim().min(2).max(15).optional(),
    annualQuota: z.number().int().min(0).max(365).optional(),
    isPaid: z.boolean().optional(),
    description: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update',
  });
export type UpdateLeaveTypeInput = z.infer<typeof updateLeaveTypeSchema>;

export const LEAVE_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type LeaveRequestStatus = (typeof LEAVE_REQUEST_STATUSES)[number];

export const createLeaveRequestSchema = z
  .object({
    leaveTypeId: z.string().trim().min(1, 'Leave category is required'),
    startDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
    endDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  });
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;

export const approveLeaveRequestSchema = z.object({
  comment: z.string().trim().max(500).optional().or(z.literal('')),
});
export type ApproveLeaveRequestInput = z.infer<typeof approveLeaveRequestSchema>;

export const rejectLeaveRequestSchema = z.object({
  comment: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});
export type RejectLeaveRequestInput = z.infer<typeof rejectLeaveRequestSchema>;

export const onboardingRequestSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(120),
  officialEmail: z.string().trim().toLowerCase().email('Enter a valid official company email'),
  adminName: z.string().trim().min(2, 'Admin name must be at least 2 characters').max(100),
  businessPhone: z.string().trim().min(5, 'Enter a valid business phone').max(30),
  industry: z.string().trim().max(100).optional().or(z.literal('')),
  companySize: z.string().trim().max(50).optional().or(z.literal('')),
  companyWebsite: z.string().trim().max(200).optional().or(z.literal('')),
  registrationNumber: z
    .string()
    .trim()
    .min(3, 'Enter a valid Registration No. / GSTIN / CIN')
    .max(60),
  requestedPlan: z.enum(COMPANY_PLANS).default('GROWTH'),
});
export type OnboardingRequestInput = z.infer<typeof onboardingRequestSchema>;

export const onboardCompanySchema = z.object({
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(120),
  officialEmail: z.string().trim().toLowerCase().email('Enter a valid official company email'),
  adminName: z.string().trim().min(2, 'Admin name must be at least 2 characters').max(100),
  businessPhone: z.string().trim().max(30).optional().or(z.literal('')),
  industry: z.string().trim().max(100).optional().or(z.literal('')),
  companySize: z.string().trim().max(50).optional().or(z.literal('')),
  companyWebsite: z.string().trim().max(200).optional().or(z.literal('')),
  registrationNumber: z.string().trim().max(60).optional().or(z.literal('')),
  plan: z.enum(COMPANY_PLANS).default('GROWTH'),
  subscriptionDays: z.number().int().min(7).max(3650).default(365),
});
export type OnboardCompanyInput = z.infer<typeof onboardCompanySchema>;

export const reviewOnboardingRequestSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT']),
    plan: z.enum(COMPANY_PLANS).optional(),
    subscriptionDays: z.number().int().min(7).max(3650).optional(),
    reviewNotes: z.string().trim().max(500).optional().or(z.literal('')),
    rejectionReason: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'REJECT' && (data.rejectionReason?.trim().length ?? 0) < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Rejection reason must be at least 10 characters',
        path: ['rejectionReason'],
      });
    }
  });
export type ReviewOnboardingRequestInput = z.infer<typeof reviewOnboardingRequestSchema>;

export const updateCompanyStatusSchema = z.object({
  status: z.enum(COMPANY_STATUSES),
});
export type UpdateCompanyStatusInput = z.infer<typeof updateCompanyStatusSchema>;

export const updateCompanyPlanSchema = z.object({
  plan: z.enum(COMPANY_PLANS),
  subscriptionDays: z.number().int().min(30).max(3650).optional(),
});
export type UpdateCompanyPlanInput = z.infer<typeof updateCompanyPlanSchema>;
