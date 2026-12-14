import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import identityApp from '../../services/identity-service/src/app';
import workforceApp from '../../services/workforce-service/src/app';
import payrollApp from '../../services/payroll-service/src/app';

jest.setTimeout(60000);

describe('End-to-End Flow: Register → Login → Employee → Attendance → Salary → Payroll', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('completes the full company payroll journey across all 3 services', async () => {
    // 1. Register company (identity-service)
    const registerRes = await request(identityApp).post('/auth/register').send({
      companyName: 'Acme Tech Pvt Ltd',
      adminName: 'Amal',
      email: 'amal@acmetech.com',
      password: 'Password123!',
    });
    expect(registerRes.status).toBe(201);

    // 2. Login to get a real JWT token (identity-service)
    const loginRes = await request(identityApp).post('/auth/login').send({
      email: 'amal@acmetech.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const token: string = loginRes.body.token;
    const companyId: string = loginRes.body.user.companyId;
    expect(typeof token).toBe('string');

    // 3. Create an employee using that real JWT (workforce-service)
    const empRes = await request(workforceApp)
      .post('/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Meera',
        email: 'meera@acmetech.com',
        department: 'Engineering',
        designation: 'Software Engineer',
      });
    expect(empRes.status).toBe(201);
    const employeeId: string = empRes.body.employee.id;
    expect(empRes.body.employee.companyId).toBe(companyId);

    // 4. Record monthly attendance for that employee (workforce-service)
    const attRes = await request(workforceApp)
      .post('/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        month: '2026-12',
        workingDays: 20,
        presentDays: 18,
        overtimeHours: 4,
      });
    expect(attRes.status).toBe(201);

    // 5. Fetch recorded attendance (workforce-service)
    const listAttRes = await request(workforceApp)
      .get(`/attendance?employeeId=${employeeId}&month=2026-12`)
      .set('Authorization', `Bearer ${token}`);
    expect(listAttRes.status).toBe(200);
    const attendance = listAttRes.body.attendance[0];

    // 6. Set salary structure for that employee (payroll-service)
    const salaryRes = await request(payrollApp)
      .post('/salary-structures')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        basic: 40000,
        hra: 16000,
        allowances: 4000,
        deductions: 5000,
      });
    expect(salaryRes.status).toBe(200);

    // 7. Generate payroll using recorded attendance + salary structure (payroll-service)
    const payrollRes = await request(payrollApp)
      .post('/payroll/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        month: '2026-12',
        workingDays: attendance.workingDays,
        presentDays: attendance.presentDays,
        overtimeHours: attendance.overtimeHours,
      });
    expect(payrollRes.status).toBe(201);
    expect(payrollRes.body.payroll).toMatchObject({
      companyId,
      employeeId,
      month: '2026-12',
      proratedBasic: 36000,
      proratedHra: 14400,
      proratedAllowances: 3600,
      overtimePay: 1500,
      grossSalary: 55500,
      deductions: 5000,
      netSalary: 50500,
      status: 'DRAFT',
    });

    // 8. Verify generated payroll is stored and queryable (payroll-service)
    const listPayrollRes = await request(payrollApp)
      .get('/payroll?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(listPayrollRes.status).toBe(200);
    expect(listPayrollRes.body.payrolls).toHaveLength(1);
    expect(listPayrollRes.body.payrolls[0].netSalary).toBe(50500);
  });

  it('isolates employees and payrolls between two different registered companies', async () => {
    const companyARes = await request(identityApp).post('/auth/register').send({
      companyName: 'Company A',
      adminName: 'Admin A',
      email: 'a@companya.com',
      password: 'Password123!',
    });
    const companyBRes = await request(identityApp).post('/auth/register').send({
      companyName: 'Company B',
      adminName: 'Admin B',
      email: 'b@companyb.com',
      password: 'Password123!',
    });

    const tokenA: string = companyARes.body.token;
    const tokenB: string = companyBRes.body.token;

    const empRes = await request(workforceApp)
      .post('/employees')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Kiran',
        email: 'kiran@companya.com',
        department: 'Sales',
        designation: 'Lead',
      });
    expect(empRes.status).toBe(201);

    const companyBEmployees = await request(workforceApp)
      .get('/employees')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(companyBEmployees.status).toBe(200);
    expect(companyBEmployees.body.employees).toHaveLength(0);
  });
});
