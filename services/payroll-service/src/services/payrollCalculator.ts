import { ValidationError } from '@paypilot/shared';

export interface PayrollCalculationInput {
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  workingDays: number;
  presentDays: number;
  overtimeHours: number;
  overtimeRatePerHour?: number;
}

export interface PayrollCalculationResult {
  proratedBasic: number;
  proratedHra: number;
  proratedAllowances: number;
  overtimePay: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
}

export function calculatePayroll(input: PayrollCalculationInput): PayrollCalculationResult {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Payroll input is required');
  }

  const {
    basic,
    hra,
    allowances,
    deductions,
    workingDays,
    presentDays,
    overtimeHours,
    overtimeRatePerHour,
  } = input;

  const requiredNumbers = [
    basic,
    hra,
    allowances,
    deductions,
    workingDays,
    presentDays,
    overtimeHours,
  ];
  if (requiredNumbers.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    throw new ValidationError('All payroll numeric fields must be finite numbers');
  }

  if (
    overtimeRatePerHour !== undefined &&
    (typeof overtimeRatePerHour !== 'number' ||
      !Number.isFinite(overtimeRatePerHour) ||
      overtimeRatePerHour < 0)
  ) {
    throw new ValidationError('overtimeRatePerHour must be a non-negative finite number');
  }

  if (basic < 0 || hra < 0 || allowances < 0 || deductions < 0 || overtimeHours < 0) {
    throw new ValidationError(
      'Salary components, deductions, and overtimeHours cannot be negative',
    );
  }

  if (workingDays <= 0) {
    throw new ValidationError('workingDays must be greater than zero');
  }

  if (presentDays < 0 || presentDays > workingDays) {
    throw new ValidationError('presentDays must be between 0 and workingDays');
  }

  const attendanceFactor = presentDays / workingDays;
  const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

  const proratedBasic = round2(basic * attendanceFactor);
  const proratedHra = round2(hra * attendanceFactor);
  const proratedAllowances = round2(allowances * attendanceFactor);

  const hourlyRate =
    overtimeRatePerHour !== undefined ? overtimeRatePerHour : (basic / workingDays / 8) * 1.5;
  const overtimePay = round2(overtimeHours * hourlyRate);

  const grossSalary = round2(proratedBasic + proratedHra + proratedAllowances + overtimePay);
  const roundedDeductions = round2(deductions);

  if (roundedDeductions > grossSalary) {
    throw new ValidationError('Deductions cannot exceed gross salary');
  }

  const netSalary = round2(grossSalary - roundedDeductions);

  return {
    proratedBasic,
    proratedHra,
    proratedAllowances,
    overtimePay,
    grossSalary,
    deductions: roundedDeductions,
    netSalary,
  };
}
