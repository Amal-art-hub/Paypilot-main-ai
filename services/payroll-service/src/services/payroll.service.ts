import {
  ConflictError,
  NotFoundError,
  type GeneratePayrollInput,
  type UpsertSalaryStructureInput,
} from '@paypilot/shared';
import { PayrollRecord, type PayrollRecordDocument } from '../models/PayrollRecord';
import { SalaryStructure } from '../models/SalaryStructure';
import { calculatePayroll } from './payrollCalculator';

export interface SalaryStructureDto {
  id: string;
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
}

export interface PayrollRecordDto {
  id: string;
  companyId: string;
  employeeId: string;
  month: string;
  workingDays: number;
  presentDays: number;
  overtimeHours: number;
  proratedBasic: number;
  proratedHra: number;
  proratedAllowances: number;
  overtimePay: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
  status: 'DRAFT' | 'APPROVED';
}

function toPayrollDto(doc: PayrollRecordDocument): PayrollRecordDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    month: doc.month,
    workingDays: doc.workingDays,
    presentDays: doc.presentDays,
    overtimeHours: doc.overtimeHours,
    proratedBasic: doc.proratedBasic,
    proratedHra: doc.proratedHra,
    proratedAllowances: doc.proratedAllowances,
    overtimePay: doc.overtimePay,
    grossSalary: doc.grossSalary,
    deductions: doc.deductions,
    netSalary: doc.netSalary,
    status: doc.status,
  };
}

export async function upsertSalaryStructure(
  companyId: string,
  input: UpsertSalaryStructureInput,
): Promise<SalaryStructureDto> {
  const doc = await SalaryStructure.findOneAndUpdate(
    { companyId, employeeId: input.employeeId },
    {
      $set: {
        basic: input.basic,
        hra: input.hra,
        allowances: input.allowances,
        deductions: input.deductions,
      },
    },
    { upsert: true, new: true },
  );

  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    basic: doc.basic,
    hra: doc.hra,
    allowances: doc.allowances,
    deductions: doc.deductions,
  };
}

export async function generatePayroll(
  companyId: string,
  input: GeneratePayrollInput,
): Promise<PayrollRecordDto> {
  const salary = await SalaryStructure.findOne({ companyId, employeeId: input.employeeId });
  if (!salary) {
    throw new NotFoundError('Salary structure not found for this employee');
  }

  const existing = await PayrollRecord.findOne({
    companyId,
    employeeId: input.employeeId,
    month: input.month,
  });
  if (existing) {
    throw new ConflictError('Payroll already generated for this employee and month');
  }

  const calculated = calculatePayroll({
    basic: salary.basic,
    hra: salary.hra,
    allowances: salary.allowances,
    deductions: salary.deductions,
    workingDays: input.workingDays,
    presentDays: input.presentDays,
    overtimeHours: input.overtimeHours,
    overtimeRatePerHour: input.overtimeRatePerHour,
  });

  const record = await PayrollRecord.create({
    companyId,
    employeeId: input.employeeId,
    month: input.month,
    workingDays: input.workingDays,
    presentDays: input.presentDays,
    overtimeHours: input.overtimeHours,
    ...calculated,
    status: 'DRAFT',
  });

  return toPayrollDto(record);
}

export async function listPayrollRecords(
  companyId: string,
  month?: string,
): Promise<PayrollRecordDto[]> {
  const query: Record<string, unknown> = { companyId };
  if (month) {
    query.month = month;
  }

  const docs = await PayrollRecord.find(query).sort({ createdAt: -1 });
  return docs.map(toPayrollDto);
}
