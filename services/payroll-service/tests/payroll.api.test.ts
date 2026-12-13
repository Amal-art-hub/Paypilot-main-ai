import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { AuthTokenPayload } from '@paypilot/shared';
import app from '../src/app';
import { PayrollRecord } from '../src/models/PayrollRecord';
import { SalaryStructure } from '../src/models/SalaryStructure';

jest.setTimeout(60000);

function makeToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET || 'paypilot-dev-secret', { expiresIn: '1h' });
}

describe('Payroll API (/salary-structures & /payroll)', () => {
  let mongoServer: MongoMemoryServer;

  const hrToken = makeToken({ userId: 'u1', companyId: 'company-a', role: 'HR_MANAGER' });
  const financeToken = makeToken({ userId: 'u2', companyId: 'company-a', role: 'FINANCE_MANAGER' });
  const otherCompanyFinanceToken = makeToken({
    userId: 'u3',
    companyId: 'company-b',
    role: 'FINANCE_MANAGER',
  });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await PayrollRecord.deleteMany({});
    await SalaryStructure.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('rejects requests without JWT token (401)', async () => {
    const res = await request(app).get('/payroll');
    expect(res.status).toBe(401);
  });

  it('blocks HR_MANAGER from generating payroll (403)', async () => {
    const res = await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-1',
        month: '2026-12',
        workingDays: 20,
        presentDays: 20,
        overtimeHours: 0,
      });

    expect(res.status).toBe(403);
  });

  it('returns 404 if employee has no salary structure', async () => {
    const res = await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        employeeId: 'emp-missing',
        month: '2026-12',
        workingDays: 20,
        presentDays: 20,
        overtimeHours: 0,
      });

    expect(res.status).toBe(404);
  });

  it('saves salary structure and generates payroll using calculatePayroll (200 / 201)', async () => {
    const salaryRes = await request(app)
      .post('/salary-structures')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: 'emp-1',
        basic: 40000,
        hra: 16000,
        allowances: 4000,
        deductions: 5000,
      });

    expect(salaryRes.status).toBe(200);
    expect(salaryRes.body.salaryStructure.basic).toBe(40000);

    const payrollRes = await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        employeeId: 'emp-1',
        month: '2026-12',
        workingDays: 20,
        presentDays: 10,
        overtimeHours: 4,
      });

    expect(payrollRes.status).toBe(201);
    expect(payrollRes.body.payroll).toMatchObject({
      companyId: 'company-a',
      employeeId: 'emp-1',
      month: '2026-12',
      proratedBasic: 20000,
      proratedHra: 8000,
      proratedAllowances: 2000,
      overtimePay: 1500,
      grossSalary: 31500,
      deductions: 5000,
      netSalary: 26500,
      status: 'DRAFT',
    });

    const listOwn = await request(app)
      .get('/payroll?month=2026-12')
      .set('Authorization', `Bearer ${financeToken}`);
    expect(listOwn.status).toBe(200);
    expect(listOwn.body.payrolls).toHaveLength(1);

    const listOther = await request(app)
      .get('/payroll')
      .set('Authorization', `Bearer ${otherCompanyFinanceToken}`);
    expect(listOther.status).toBe(200);
    expect(listOther.body.payrolls).toHaveLength(0);
  });

  it('returns 400 when presentDays exceeds workingDays and 409 on duplicate month payroll', async () => {
    await request(app).post('/salary-structures').set('Authorization', `Bearer ${hrToken}`).send({
      employeeId: 'emp-2',
      basic: 40000,
      hra: 16000,
      allowances: 4000,
      deductions: 5000,
    });

    const badRes = await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        employeeId: 'emp-2',
        month: '2026-12',
        workingDays: 20,
        presentDays: 25,
        overtimeHours: 0,
      });
    expect(badRes.status).toBe(400);

    await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        employeeId: 'emp-2',
        month: '2026-12',
        workingDays: 20,
        presentDays: 20,
        overtimeHours: 0,
      });

    const dupRes = await request(app)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        employeeId: 'emp-2',
        month: '2026-12',
        workingDays: 20,
        presentDays: 20,
        overtimeHours: 0,
      });
    expect(dupRes.status).toBe(409);
  });
});
