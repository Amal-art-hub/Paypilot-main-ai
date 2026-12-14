import { ValidationError } from '@paypilot/shared';

const STANDARD_HOURS_PER_DAY = 8;
const DEFAULT_OVERTIME_MULTIPLIER = 1.5;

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

/** Rounds a currency figure to 2 decimal places (paise precision). */
function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function assertNonNegativeFinite(value: unknown, fieldName: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative finite number`);
  }
}

function validatePayrollInput(input: PayrollCalculationInput): void {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Payroll input is required');
  }

  const nonNegativeFields: Array<keyof PayrollCalculationInput> = [
    'basic',
    'hra',
    'allowances',
    'deductions',
    'presentDays',
    'overtimeHours',
  ];

  for (const field of nonNegativeFields) {
    assertNonNegativeFinite(input[field], field);
  }

  if (input.overtimeRatePerHour !== undefined) {
    assertNonNegativeFinite(input.overtimeRatePerHour, 'overtimeRatePerHour');
  }

  if (
    typeof input.workingDays !== 'number' ||
    !Number.isFinite(input.workingDays) ||
    input.workingDays <= 0
  ) {
    throw new ValidationError('workingDays must be a finite number greater than zero');
  }

  if (input.presentDays > input.workingDays) {
    throw new ValidationError('presentDays cannot exceed workingDays');
  }
}

function computeOvertimePay(input: PayrollCalculationInput): number {
  const hourlyRate =
    input.overtimeRatePerHour ??
    (input.basic / input.workingDays / STANDARD_HOURS_PER_DAY) * DEFAULT_OVERTIME_MULTIPLIER;

  return roundCurrency(input.overtimeHours * hourlyRate);
}

/** Calculates prorated monthly earnings, overtime pay, and net salary for an employee. */
export function calculatePayroll(input: PayrollCalculationInput): PayrollCalculationResult {
  validatePayrollInput(input);

  const attendanceFactor = input.presentDays / input.workingDays;
  const proratedBasic = roundCurrency(input.basic * attendanceFactor);
  const proratedHra = roundCurrency(input.hra * attendanceFactor);
  const proratedAllowances = roundCurrency(input.allowances * attendanceFactor);
  const overtimePay = computeOvertimePay(input);

  const grossSalary = roundCurrency(proratedBasic + proratedHra + proratedAllowances + overtimePay);
  const deductions = roundCurrency(input.deductions);

  if (deductions > grossSalary) {
    throw new ValidationError('Deductions cannot exceed gross salary');
  }

  return {
    proratedBasic,
    proratedHra,
    proratedAllowances,
    overtimePay,
    grossSalary,
    deductions,
    netSalary: roundCurrency(grossSalary - deductions),
  };
}
