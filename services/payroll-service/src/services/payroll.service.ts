import mongoose from 'mongoose';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  type ApproveSalaryRevisionInput,
  type CreateSalaryRevisionInput,
  type GeneratePayrollInput,
  type RejectSalaryRevisionInput,
  type SalaryRevisionStatus,
  type UpsertSalaryStructureInput,
} from '@paypilot/shared';
import { PayrollRecord, type PayrollRecordDocument } from '../models/PayrollRecord';
import {
  SalaryHistory,
  type SalaryHistoryDocument,
  type SalaryHistorySource,
} from '../models/SalaryHistory';
import {
  SalaryRevision,
  type SalaryRevisionDocument,
  type SalarySnapshotSchemaType,
} from '../models/SalaryRevision';
import { SalaryStructure, type SalaryStructureDocument } from '../models/SalaryStructure';
import { calculatePayroll } from './payrollCalculator';

export interface SalaryStructureDto {
  id: string;
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
  effectiveFrom: string;
  updatedAt?: Date;
}

export interface SalaryHistoryDto {
  id: string;
  companyId: string;
  employeeId: string;
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
  grossSalary: number;
  netSalary: number;
  effectiveFrom: string;
  effectiveTo?: string;
  source: SalaryHistorySource;
  revisionId?: string;
  changedBy?: string;
  note?: string;
  createdAt: Date;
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

export function computeSalaryTotals(input: {
  basic: number;
  hra: number;
  allowances: number;
  deductions: number;
}) {
  const grossSalary = input.basic + input.hra + input.allowances;
  const netSalary = Math.max(0, grossSalary - input.deductions);
  return { grossSalary, netSalary };
}

function toSalaryDto(doc: SalaryStructureDocument): SalaryStructureDto {
  const { grossSalary, netSalary } = computeSalaryTotals(doc);
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    basic: doc.basic,
    hra: doc.hra,
    allowances: doc.allowances,
    deductions: doc.deductions,
    grossSalary,
    netSalary,
    effectiveFrom: doc.effectiveFrom,
    updatedAt: doc.updatedAt,
  };
}

function toHistoryDto(doc: SalaryHistoryDocument): SalaryHistoryDto {
  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    basic: doc.basic,
    hra: doc.hra,
    allowances: doc.allowances,
    deductions: doc.deductions,
    grossSalary: doc.grossSalary,
    netSalary: doc.netSalary,
    effectiveFrom: doc.effectiveFrom,
    effectiveTo: doc.effectiveTo,
    source: doc.source,
    revisionId: doc.revisionId,
    changedBy: doc.changedBy,
    note: doc.note,
    createdAt: doc.createdAt,
  };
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
  actorUserId?: string,
): Promise<SalaryStructureDto> {
  const effectiveFrom = input.effectiveFrom || new Date().toISOString().slice(0, 10);
  const existing = await SalaryStructure.findOne({ companyId, employeeId: input.employeeId });

  const doc = await SalaryStructure.findOneAndUpdate(
    { companyId, employeeId: input.employeeId },
    {
      $set: {
        basic: input.basic,
        hra: input.hra,
        allowances: input.allowances,
        deductions: input.deductions,
        effectiveFrom,
      },
    },
    { upsert: true, new: true },
  );

  // പഴയ open history entry close ചെയ്ത്, പുതിയ salary snapshot Passbook-ൽ save ചെയ്യുന്നു
  await SalaryHistory.updateMany(
    { companyId, employeeId: input.employeeId, effectiveTo: { $exists: false } },
    { $set: { effectiveTo: effectiveFrom } },
  );

  const { grossSalary, netSalary } = computeSalaryTotals(doc);
  await SalaryHistory.create({
    companyId,
    employeeId: input.employeeId,
    basic: doc.basic,
    hra: doc.hra,
    allowances: doc.allowances,
    deductions: doc.deductions,
    grossSalary,
    netSalary,
    effectiveFrom,
    source: existing ? 'DIRECT_UPDATE' : 'INITIAL',
    changedBy: actorUserId,
    note: existing ? 'Direct salary structure update' : 'Initial salary structure assigned',
  });

  return toSalaryDto(doc);
}

export async function listSalaryStructures(companyId: string): Promise<SalaryStructureDto[]> {
  await syncDueSalaryRevisions(companyId);
  const docs = await SalaryStructure.find({ companyId }).sort({ updatedAt: -1 });
  return docs.map(toSalaryDto);
}

export async function getEmployeeSalaryWithHistory(
  companyId: string,
  employeeId: string,
): Promise<{
  salaryStructure: SalaryStructureDto | null;
  history: SalaryHistoryDto[];
  revisions: SalaryRevisionDto[];
}> {
  await syncDueSalaryRevisions(companyId, employeeId);
  const [doc, historyDocs, revisionDocs] = await Promise.all([
    SalaryStructure.findOne({ companyId, employeeId }),
    SalaryHistory.find({ companyId, employeeId }).sort({ createdAt: -1 }),
    SalaryRevision.find({ companyId, employeeId }).sort({ createdAt: -1 }),
  ]);

  return {
    salaryStructure: doc ? toSalaryDto(doc) : null,
    history: historyDocs.map(toHistoryDto),
    revisions: revisionDocs.map(toRevisionDto),
  };
}

export async function generatePayroll(
  companyId: string,
  input: GeneratePayrollInput,
): Promise<PayrollRecordDto> {
  await syncDueSalaryRevisions(companyId, input.employeeId);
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

export interface SalaryRevisionDto {
  id: string;
  companyId: string;
  employeeId: string;
  previousSalary: SalarySnapshotSchemaType;
  proposedSalary: SalarySnapshotSchemaType;
  netDelta: number;
  percentageChange: number;
  reason: string;
  effectiveDate: string;
  status: SalaryRevisionStatus;
  appliedToStructure: boolean;
  appliedAt?: Date;
  requestedBy: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewerComment?: string;
  createdAt: Date;
}

function toRevisionDto(doc: SalaryRevisionDocument): SalaryRevisionDto {
  const prevNet = doc.previousSalary.netSalary;
  const propNet = doc.proposedSalary.netSalary;
  const netDelta = propNet - prevNet;
  const percentageChange = prevNet > 0 ? Number(((netDelta / prevNet) * 100).toFixed(1)) : 0;

  return {
    id: String(doc._id),
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    previousSalary: doc.previousSalary,
    proposedSalary: doc.proposedSalary,
    netDelta,
    percentageChange,
    reason: doc.reason,
    effectiveDate: doc.effectiveDate,
    status: doc.status,
    appliedToStructure: doc.appliedToStructure,
    appliedAt: doc.appliedAt,
    requestedBy: doc.requestedBy,
    reviewedBy: doc.reviewedBy,
    reviewedAt: doc.reviewedAt,
    reviewerComment: doc.reviewerComment,
    createdAt: doc.createdAt,
  };
}

export async function createSalaryRevision(
  companyId: string,
  input: CreateSalaryRevisionInput,
  requestedBy: string,
): Promise<SalaryRevisionDto> {
  // 1. പഴയ (current) salary structure ഉണ്ടോ എന്ന് check ചെയ്യുന്നു
  const current = await SalaryStructure.findOne({ companyId, employeeId: input.employeeId });
  if (!current) {
    throw new NotFoundError('Assign an initial salary structure before requesting a revision');
  }

  // 2. ഇതിനകം PENDING revision ഉണ്ടെങ്കിൽ duplicate തടയുന്നു
  const pending = await SalaryRevision.findOne({
    companyId,
    employeeId: input.employeeId,
    status: 'PENDING',
  });
  if (pending) {
    throw new ConflictError('A pending salary revision request already exists for this employee');
  }

  // 3. Previous vs Proposed snapshots backend-ൽ കണക്കുകൂട്ടുന്നു
  const prevTotals = computeSalaryTotals(current);
  const propTotals = computeSalaryTotals({
    basic: input.proposedBasic,
    hra: input.proposedHra,
    allowances: input.proposedAllowances,
    deductions: input.proposedDeductions,
  });

  // 4. PENDING ആയി save ചെയ്യുന്നു — current SalaryStructure ഇപ്പോൾ മാറ്റുന്നില്ല!
  const doc = await SalaryRevision.create({
    companyId,
    employeeId: input.employeeId,
    previousSalary: {
      basic: current.basic,
      hra: current.hra,
      allowances: current.allowances,
      deductions: current.deductions,
      grossSalary: prevTotals.grossSalary,
      netSalary: prevTotals.netSalary,
    },
    proposedSalary: {
      basic: input.proposedBasic,
      hra: input.proposedHra,
      allowances: input.proposedAllowances,
      deductions: input.proposedDeductions,
      grossSalary: propTotals.grossSalary,
      netSalary: propTotals.netSalary,
    },
    reason: input.reason,
    effectiveDate: input.effectiveDate,
    status: 'PENDING',
    appliedToStructure: false,
    requestedBy,
  });

  return toRevisionDto(doc);
}

export async function listSalaryRevisions(
  companyId: string,
  filters?: { employeeId?: string; status?: SalaryRevisionStatus },
): Promise<SalaryRevisionDto[]> {
  await syncDueSalaryRevisions(companyId, filters?.employeeId);
  const query: Record<string, unknown> = { companyId };
  if (filters?.employeeId) query.employeeId = filters.employeeId;
  if (filters?.status) query.status = filters.status;

  const docs = await SalaryRevision.find(query).sort({ createdAt: -1 });
  return docs.map(toRevisionDto);
}

export async function syncDueSalaryRevisions(
  companyId: string,
  employeeId?: string,
  asOfDate?: string,
): Promise<number> {
  const cutoff = asOfDate || new Date().toISOString().slice(0, 10);
  const query: Record<string, unknown> = {
    companyId,
    status: 'APPROVED',
    appliedToStructure: false,
    effectiveDate: { $lte: cutoff },
  };
  if (employeeId) query.employeeId = employeeId;

  const dueDocs = await SalaryRevision.find(query).sort({ effectiveDate: 1, createdAt: 1 });
  for (const doc of dueDocs) {
    await applyRevisionToSalaryStructure(doc, doc.reviewedBy);
  }
  return dueDocs.length;
}

export async function applyRevisionToSalaryStructure(
  doc: SalaryRevisionDocument,
  actorUserId?: string,
): Promise<void> {
  if (doc.appliedToStructure) return;

  await SalaryStructure.findOneAndUpdate(
    { companyId: doc.companyId, employeeId: doc.employeeId },
    {
      $set: {
        basic: doc.proposedSalary.basic,
        hra: doc.proposedSalary.hra,
        allowances: doc.proposedSalary.allowances,
        deductions: doc.proposedSalary.deductions,
        effectiveFrom: doc.effectiveDate,
      },
    },
    { upsert: true, new: true },
  );

  await SalaryHistory.updateMany(
    { companyId: doc.companyId, employeeId: doc.employeeId, effectiveTo: { $exists: false } },
    { $set: { effectiveTo: doc.effectiveDate } },
  );

  await SalaryHistory.create({
    companyId: doc.companyId,
    employeeId: doc.employeeId,
    basic: doc.proposedSalary.basic,
    hra: doc.proposedSalary.hra,
    allowances: doc.proposedSalary.allowances,
    deductions: doc.proposedSalary.deductions,
    grossSalary: doc.proposedSalary.grossSalary,
    netSalary: doc.proposedSalary.netSalary,
    effectiveFrom: doc.effectiveDate,
    source: 'REVISION',
    revisionId: String(doc._id),
    changedBy: actorUserId || doc.reviewedBy,
    note: doc.reason,
  });

  doc.appliedToStructure = true;
  doc.appliedAt = new Date();
  await doc.save();
}

export async function approveSalaryRevision(
  companyId: string,
  revisionId: string,
  input: ApproveSalaryRevisionInput,
  reviewerUserId: string,
): Promise<SalaryRevisionDto> {
  if (!mongoose.Types.ObjectId.isValid(revisionId)) {
    throw new NotFoundError('Salary revision request not found');
  }

  const doc = await SalaryRevision.findOne({ _id: revisionId, companyId });
  if (!doc) {
    throw new NotFoundError('Salary revision request not found');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Only pending salary revision requests can be reviewed');
  }

  if (doc.requestedBy === reviewerUserId) {
    throw new ForbiddenError('You cannot approve your own salary revision request');
  }

  doc.status = 'APPROVED';
  doc.reviewedBy = reviewerUserId;
  doc.reviewedAt = new Date();
  if (input.comment && input.comment.trim()) {
    doc.reviewerComment = input.comment.trim();
  }
  await doc.save();

  const today = new Date().toISOString().slice(0, 10);
  if (doc.effectiveDate <= today) {
    await applyRevisionToSalaryStructure(doc, reviewerUserId);
  }

  return toRevisionDto(doc);
}

export async function rejectSalaryRevision(
  companyId: string,
  revisionId: string,
  input: RejectSalaryRevisionInput,
  reviewerUserId: string,
): Promise<SalaryRevisionDto> {
  if (!mongoose.Types.ObjectId.isValid(revisionId)) {
    throw new NotFoundError('Salary revision request not found');
  }

  const doc = await SalaryRevision.findOne({ _id: revisionId, companyId });
  if (!doc) {
    throw new NotFoundError('Salary revision request not found');
  }

  if (doc.status !== 'PENDING') {
    throw new ConflictError('Only pending salary revision requests can be reviewed');
  }

  if (doc.requestedBy === reviewerUserId) {
    throw new ForbiddenError('You cannot reject your own salary revision request');
  }

  doc.status = 'REJECTED';
  doc.reviewedBy = reviewerUserId;
  doc.reviewedAt = new Date();
  doc.reviewerComment = input.comment.trim();
  await doc.save();

  return toRevisionDto(doc);
}
