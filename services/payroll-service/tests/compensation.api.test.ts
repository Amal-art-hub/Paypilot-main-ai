import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { AuthTokenPayload } from '@paypilot/shared';
import app from '../src/app';
import { PayrollRecord } from '../src/models/PayrollRecord';
import { SalaryHistory } from '../src/models/SalaryHistory';
import { SalaryRevision } from '../src/models/SalaryRevision';
import { SalaryStructure } from '../src/models/SalaryStructure';
import { syncDueSalaryRevisions } from '../src/services/payroll.service';

jest.setTimeout(60000);

function makeToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET || 'paypilot-dev-secret', { expiresIn: '1h' });
}

describe('Compensation API (Week 3 — Structures, History, Revisions & Approvals)', () => {
  let mongoServer: MongoMemoryServer;

  const adminToken = makeToken({
    userId: 'u-admin',
    companyId: 'company-a',
    role: 'COMPANY_ADMIN',
  });
  const hrToken = makeToken({
    userId: 'u-hr',
    companyId: 'company-a',
    role: 'HR_MANAGER',
  });
  const financeToken = makeToken({
    userId: 'u-fin',
    companyId: 'company-a',
    role: 'FINANCE_MANAGER',
  });
  const employeeToken = makeToken({
    userId: 'u-emp',
    companyId: 'company-a',
    role: 'EMPLOYEE',
  });
  const otherCompanyFinanceToken = makeToken({
    userId: 'u-other-fin',
    companyId: 'company-b',
    role: 'FINANCE_MANAGER',
  });

  const today = new Date().toISOString().slice(0, 10);

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Promise.all([
      PayrollRecord.deleteMany({}),
      SalaryStructure.deleteMany({}),
      SalaryHistory.deleteMany({}),
      SalaryRevision.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('assigns and updates salary structures, blocks deductions > gross (400), and records history', async () => {
    const invalidRes = await request(app)
      .post('/salary-structures')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-1',
        basic: 10000,
        hra: 0,
        allowances: 0,
        deductions: 15000,
      });
    expect(invalidRes.status).toBe(400);

    const assignRes = await request(app)
      .post('/salary-structures')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-1',
        basic: 40000,
        hra: 10000,
        allowances: 5000,
        deductions: 3000,
        effectiveFrom: '2026-01-01',
      });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.salaryStructure).toMatchObject({
      companyId: 'company-a',
      employeeId: 'emp-1',
      grossSalary: 55000,
      netSalary: 52000,
      effectiveFrom: '2026-01-01',
    });

    const updateRes = await request(app)
      .post('/salary-structures')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-1',
        basic: 45000,
        hra: 10000,
        allowances: 5000,
        deductions: 3000,
        effectiveFrom: '2026-04-01',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.salaryStructure.netSalary).toBe(57000);

    const detailRes = await request(app)
      .get('/salary-structures/emp-1')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.salaryStructure.netSalary).toBe(57000);
    expect(detailRes.body.history).toHaveLength(2);
    expect(detailRes.body.history[0]).toMatchObject({
      source: 'DIRECT_UPDATE',
      basic: 45000,
      netSalary: 57000,
      effectiveFrom: '2026-04-01',
    });
    expect(detailRes.body.history[0].effectiveTo).toBeUndefined();
    expect(detailRes.body.history[1]).toMatchObject({
      source: 'INITIAL',
      basic: 40000,
      netSalary: 52000,
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-04-01',
    });
  });

  it('requires initial salary (404), submits pending revision, keeps current salary unchanged, and blocks duplicates (409)', async () => {
    const noSalaryRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-no-salary',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Annual increment',
        effectiveDate: today,
      });
    expect(noSalaryRes.status).toBe(404);

    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-2',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
    });

    const revRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-2',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Promoted to Tech Lead',
        effectiveDate: today,
      });
    expect(revRes.status).toBe(201);
    expect(revRes.body.revision).toMatchObject({
      companyId: 'company-a',
      employeeId: 'emp-2',
      status: 'PENDING',
      appliedToStructure: false,
      netDelta: 10000,
      percentageChange: 19.2,
      requestedBy: 'u-hr',
    });
    expect(revRes.body.revision.previousSalary.netSalary).toBe(52000);
    expect(revRes.body.revision.proposedSalary.netSalary).toBe(62000);

    // Current SalaryStructure must remain unchanged while PENDING
    const salRes = await request(app)
      .get('/salary-structures/emp-2')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(salRes.body.salaryStructure.netSalary).toBe(52000);

    // Duplicate PENDING revision must return 409 Conflict
    const dupRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-2',
        proposedBasic: 55000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Second raise attempt',
        effectiveDate: today,
      });
    expect(dupRes.status).toBe(409);
  });

  it('enforces RBAC and Separation of Duties (403 for EMPLOYEE, HR approval, and self-approval)', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-sod',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
    });

    const empCreate = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        employeeId: 'emp-sod',
        proposedBasic: 90000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Self raise attempt',
        effectiveDate: today,
      });
    expect(empCreate.status).toBe(403);

    const empList = await request(app)
      .get('/salary-revisions')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(empList.status).toBe(403);

    const adminRevRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: 'emp-sod',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Admin submitted raise',
        effectiveDate: today,
      });
    expect(adminRevRes.status).toBe(201);
    const revId = adminRevRes.body.revision.id;

    // HR_MANAGER cannot approve or reject any revision (403)
    const hrApprove = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ comment: 'Trying to approve' });
    expect(hrApprove.status).toBe(403);

    const hrReject = await request(app)
      .patch(`/salary-revisions/${revId}/reject`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ comment: 'Trying to reject' });
    expect(hrReject.status).toBe(403);

    // COMPANY_ADMIN who created the revision cannot approve or reject their own request (403)
    const selfApprove = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comment: 'Approving my own request' });
    expect(selfApprove.status).toBe(403);

    const selfReject = await request(app)
      .patch(`/salary-revisions/${revId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comment: 'Rejecting my own request' });
    expect(selfReject.status).toBe(403);
  });

  it('requires rejection comment (400), rejects cleanly without changing salary, blocks re-review (409), and allows resubmission', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-rej',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
    });

    const revRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-rej',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Promoted to Tech Lead',
        effectiveDate: today,
      });
    const revId = revRes.body.revision.id;

    const badReject = await request(app)
      .patch(`/salary-revisions/${revId}/reject`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ comment: 'no' });
    expect(badReject.status).toBe(400);

    const rejectRes = await request(app)
      .patch(`/salary-revisions/${revId}/reject`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ comment: 'Exceeds Q4 budget, please revise' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.revision).toMatchObject({
      status: 'REJECTED',
      appliedToStructure: false,
      reviewedBy: 'u-fin',
      reviewerComment: 'Exceeds Q4 budget, please revise',
    });

    // Salary remains unchanged
    const salRes = await request(app)
      .get('/salary-structures/emp-rej')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(salRes.body.salaryStructure.netSalary).toBe(52000);
    expect(salRes.body.history).toHaveLength(1);

    // Re-reviewing a non-pending revision returns 409
    const reApprove = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ comment: 'Late approval' });
    expect(reApprove.status).toBe(409);

    // HR can now submit a new revision request
    const resubmitRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-rej',
        proposedBasic: 46000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Adjusted raise per budget',
        effectiveDate: today,
      });
    expect(resubmitRes.status).toBe(201);
  });

  it('applies approval immediately when effectiveDate <= today and preserves history & audit trail', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-imm',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
      effectiveFrom: '2026-01-01',
    });

    const revRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-imm',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Promoted to Tech Lead',
        effectiveDate: today,
      });
    const revId = revRes.body.revision.id;

    const approveRes = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ comment: 'Approved for immediate effect' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.revision).toMatchObject({
      status: 'APPROVED',
      appliedToStructure: true,
      reviewedBy: 'u-fin',
      reviewerComment: 'Approved for immediate effect',
    });

    const detailRes = await request(app)
      .get('/salary-structures/emp-imm')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.salaryStructure.netSalary).toBe(62000);
    expect(detailRes.body.history).toHaveLength(2);
    expect(detailRes.body.history[0]).toMatchObject({
      source: 'REVISION',
      netSalary: 62000,
      revisionId: revId,
      note: 'Promoted to Tech Lead',
    });
    expect(detailRes.body.history[1]).toMatchObject({
      source: 'INITIAL',
      netSalary: 52000,
      effectiveTo: today,
    });
    expect(detailRes.body.revisions).toHaveLength(1);
    expect(detailRes.body.revisions[0].status).toBe('APPROVED');
  });

  it('schedules future effectiveDate approval and auto-applies once due via syncDueSalaryRevisions', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-future',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
      effectiveFrom: '2026-01-01',
    });

    const revRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-future',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Future appraisal cycle',
        effectiveDate: '2099-01-01',
      });
    const revId = revRes.body.revision.id;

    const approveRes = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ comment: 'Scheduled for next year' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.revision).toMatchObject({
      status: 'APPROVED',
      appliedToStructure: false,
    });

    // SalaryStructure must still reflect the old salary before the effective date arrives
    const beforeDue = await request(app)
      .get('/salary-structures/emp-future')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(beforeDue.body.salaryStructure.netSalary).toBe(52000);
    expect(beforeDue.body.history).toHaveLength(1);

    // Simulate effective date arriving
    const appliedCount = await syncDueSalaryRevisions('company-a', 'emp-future', '2099-01-01');
    expect(appliedCount).toBe(1);

    const afterDue = await request(app)
      .get('/salary-structures/emp-future')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(afterDue.body.salaryStructure.netSalary).toBe(62000);
    expect(afterDue.body.history).toHaveLength(2);
    expect(afterDue.body.history[0]).toMatchObject({
      source: 'REVISION',
      netSalary: 62000,
      effectiveFrom: '2099-01-01',
      revisionId: revId,
    });
    expect(afterDue.body.history[1]).toMatchObject({
      source: 'INITIAL',
      netSalary: 52000,
      effectiveTo: '2099-01-01',
    });
    expect(afterDue.body.revisions[0].appliedToStructure).toBe(true);
  });

  it('isolates salary structures, history, and revisions strictly by companyId (404 across tenants)', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-iso',
      basic: 40000,
      hra: 10000,
      allowances: 5000,
      deductions: 3000,
    });

    const revRes = await request(app)
      .post('/salary-revisions')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-iso',
        proposedBasic: 50000,
        proposedHra: 10000,
        proposedAllowances: 5000,
        proposedDeductions: 3000,
        reason: 'Company A private hike',
        effectiveDate: today,
      });
    const revId = revRes.body.revision.id;

    const listSalOther = await request(app)
      .get('/salary-structures')
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`);
    expect(listSalOther.status).toBe(200);
    expect(listSalOther.body.salaryStructures).toHaveLength(0);

    const listRevOther = await request(app)
      .get('/salary-revisions')
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`);
    expect(listRevOther.status).toBe(200);
    expect(listRevOther.body.revisions).toHaveLength(0);

    const detailOther = await request(app)
      .get('/salary-structures/emp-iso')
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`);
    expect(detailOther.status).toBe(200);
    expect(detailOther.body.salaryStructure).toBeNull();
    expect(detailOther.body.history).toHaveLength(0);
    expect(detailOther.body.revisions).toHaveLength(0);

    const approveOther = await request(app)
      .patch(`/salary-revisions/${revId}/approve`)
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`)
      .send({ comment: 'Cross-tenant approve attempt' });
    expect(approveOther.status).toBe(404);

    const rejectOther = await request(app)
      .patch(`/salary-revisions/${revId}/reject`)
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`)
      .send({ comment: 'Cross-tenant reject attempt' });
    expect(rejectOther.status).toBe(404);
  });
});
