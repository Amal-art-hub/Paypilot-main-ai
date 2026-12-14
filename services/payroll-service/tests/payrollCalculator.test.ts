import { ValidationError } from '@paypilot/shared';
import { calculatePayroll, type PayrollCalculationInput } from '../src/services/payrollCalculator';

describe('calculatePayroll (TDD)', () => {
  const baseInput: PayrollCalculationInput = {
    basic: 40000,
    hra: 16000,
    allowances: 4000,
    deductions: 5000,
    workingDays: 20,
    presentDays: 20,
    overtimeHours: 0,
  };

  describe('success scenarios', () => {
    it('calculates full-month salary with zero overtime', () => {
      const result = calculatePayroll(baseInput);

      expect(result).toEqual({
        proratedBasic: 40000,
        proratedHra: 16000,
        proratedAllowances: 4000,
        overtimePay: 0,
        grossSalary: 60000,
        deductions: 5000,
        netSalary: 55000,
      });
    });

    it('prorates basic, hra, and allowances based on presentDays / workingDays', () => {
      const result = calculatePayroll({
        ...baseInput,
        presentDays: 10,
      });

      expect(result).toEqual({
        proratedBasic: 20000,
        proratedHra: 8000,
        proratedAllowances: 2000,
        overtimePay: 0,
        grossSalary: 30000,
        deductions: 5000,
        netSalary: 25000,
      });
    });

    it('calculates overtime pay using default 1.5x basic hourly rate', () => {
      // Hourly basic = 40000 / 20 / 8 = 250; overtime rate = 375; 4 hrs = 1500
      const result = calculatePayroll({
        ...baseInput,
        overtimeHours: 4,
      });

      expect(result.overtimePay).toBe(1500);
      expect(result.grossSalary).toBe(61500);
      expect(result.netSalary).toBe(56500);
    });

    it('uses custom overtimeRatePerHour when provided', () => {
      const result = calculatePayroll({
        ...baseInput,
        overtimeHours: 5,
        overtimeRatePerHour: 500,
      });

      expect(result.overtimePay).toBe(2500);
      expect(result.grossSalary).toBe(62500);
      expect(result.netSalary).toBe(57500);
    });

    it('rounds monetary values cleanly to 2 decimal places', () => {
      const result = calculatePayroll({
        basic: 30000,
        hra: 10000,
        allowances: 2500,
        deductions: 1000.33,
        workingDays: 22,
        presentDays: 17,
        overtimeHours: 3,
      });

      expect(result.proratedBasic).toBe(23181.82);
      expect(result.proratedHra).toBe(7727.27);
      expect(result.proratedAllowances).toBe(1931.82);
      expect(result.overtimePay).toBe(767.05);
      expect(result.grossSalary).toBe(33607.96);
      expect(result.netSalary).toBe(32607.63);
    });

    it('allows zero presentDays with zero deductions', () => {
      const result = calculatePayroll({
        ...baseInput,
        presentDays: 0,
        deductions: 0,
      });

      expect(result.grossSalary).toBe(0);
      expect(result.netSalary).toBe(0);
    });
  });

  describe('failure scenarios', () => {
    it('throws ValidationError when basic salary is negative', () => {
      expect(() => calculatePayroll({ ...baseInput, basic: -1000 })).toThrow(ValidationError);
    });

    it('throws ValidationError when hra, allowances, deductions, or overtimeHours is negative', () => {
      expect(() => calculatePayroll({ ...baseInput, hra: -1 })).toThrow(ValidationError);
      expect(() => calculatePayroll({ ...baseInput, allowances: -1 })).toThrow(ValidationError);
      expect(() => calculatePayroll({ ...baseInput, deductions: -1 })).toThrow(ValidationError);
      expect(() => calculatePayroll({ ...baseInput, overtimeHours: -2 })).toThrow(ValidationError);
    });

    it('throws ValidationError when workingDays is zero or negative', () => {
      expect(() => calculatePayroll({ ...baseInput, workingDays: 0 })).toThrow(ValidationError);
      expect(() => calculatePayroll({ ...baseInput, workingDays: -5 })).toThrow(ValidationError);
    });

    it('throws ValidationError when presentDays exceeds workingDays or is negative', () => {
      expect(() => calculatePayroll({ ...baseInput, workingDays: 20, presentDays: 21 })).toThrow(
        ValidationError,
      );
      expect(() => calculatePayroll({ ...baseInput, presentDays: -1 })).toThrow(ValidationError);
    });

    it('throws ValidationError when required fields are missing or NaN', () => {
      const invalidInput = { basic: 40000 } as unknown as PayrollCalculationInput;
      expect(() => calculatePayroll(invalidInput)).toThrow(ValidationError);

      expect(() => calculatePayroll({ ...baseInput, basic: Number.NaN })).toThrow(ValidationError);
    });

    it('throws ValidationError when deductions exceed gross salary', () => {
      expect(() =>
        calculatePayroll({
          ...baseInput,
          presentDays: 5,
          deductions: 20000,
        }),
      ).toThrow(ValidationError);
    });
  });
});
