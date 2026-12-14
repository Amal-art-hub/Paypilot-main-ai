import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { AuthTokenPayload } from '@paypilot/shared';
import app from '../src/app';
import { Attendance } from '../src/models/Attendance';
import { Employee } from '../src/models/Employee';

jest.setTimeout(60000);

function makeToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET || 'paypilot-dev-secret', { expiresIn: '1h' });
}

describe('Workforce API (/employees & /attendance)', () => {
  let mongoServer: MongoMemoryServer;

  const hrToken = makeToken({ userId: 'u1', companyId: 'company-a', role: 'HR_MANAGER' });
  const otherCompanyToken = makeToken({
    userId: 'u2',
    companyId: 'company-b',
    role: 'COMPANY_ADMIN',
  });
  const employeeToken = makeToken({ userId: 'u3', companyId: 'company-a', role: 'EMPLOYEE' });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Attendance.deleteMany({});
    await Employee.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('rejects requests without a JWT token (401)', async () => {
    const res = await request(app).get('/employees');
    expect(res.status).toBe(401);
  });

  it('blocks EMPLOYEE role from creating employees (403)', async () => {
    const res = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        name: 'Rahul',
        email: 'rahul@acme.com',
        department: 'Engineering',
        designation: 'Developer',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('creates and lists employees isolated by companyId (201 / 200)', async () => {
    const createRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Rahul',
        email: 'rahul@acme.com',
        department: 'Engineering',
        designation: 'Developer',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.employee).toMatchObject({
      companyId: 'company-a',
      name: 'Rahul',
      email: 'rahul@acme.com',
    });

    const listOwn = await request(app).get('/employees').set('Authorization', `Bearer ${hrToken}`);
    expect(listOwn.status).toBe(200);
    expect(listOwn.body.employees).toHaveLength(1);

    const listOther = await request(app)
      .get('/employees')
      .set('Authorization', `Bearer ${otherCompanyToken}`);
    expect(listOther.status).toBe(200);
    expect(listOther.body.employees).toHaveLength(0);
  });

  it('returns 409 on duplicate employee email in the same company', async () => {
    const body = {
      name: 'Rahul',
      email: 'rahul@acme.com',
      department: 'Engineering',
      designation: 'Developer',
    };

    await request(app).post('/employees').set('Authorization', `Bearer ${hrToken}`).send(body);
    const dup = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send(body);

    expect(dup.status).toBe(409);
  });

  it('records monthly attendance (201) and rejects invalid presentDays > workingDays (400)', async () => {
    const empRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Meera',
        email: 'meera@acme.com',
        department: 'Finance',
        designation: 'Analyst',
      });

    const employeeId = empRes.body.employee.id;

    const badAtt = await request(app)
      .post('/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId,
        month: '2026-12',
        workingDays: 20,
        presentDays: 22,
        overtimeHours: 2,
      });

    expect(badAtt.status).toBe(400);
    expect(badAtt.body.error.code).toBe('VALIDATION_ERROR');

    const goodAtt = await request(app)
      .post('/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId,
        month: '2026-12',
        workingDays: 20,
        presentDays: 18,
        overtimeHours: 5,
      });

    expect(goodAtt.status).toBe(201);
    expect(goodAtt.body.attendance).toMatchObject({
      companyId: 'company-a',
      employeeId,
      month: '2026-12',
      workingDays: 20,
      presentDays: 18,
      overtimeHours: 5,
    });
  });

  it('returns 404 when recording attendance for another company employee', async () => {
    const empRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Meera',
        email: 'meera@acme.com',
        department: 'Finance',
        designation: 'Analyst',
      });

    const res = await request(app)
      .post('/attendance')
      .set('Authorization', `Bearer ${otherCompanyToken}`)
      .send({
        employeeId: empRes.body.employee.id,
        month: '2026-12',
        workingDays: 20,
        presentDays: 20,
        overtimeHours: 0,
      });

    expect(res.status).toBe(404);
  });
});
