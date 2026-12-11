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

export function calculatePayroll(_input: PayrollCalculationInput): PayrollCalculationResult {
  throw new Error('Not implemented');
}
