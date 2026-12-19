import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { AuthTokenPayload } from '@paypilot/shared';
import app from '../src/app';
import { Attendance } from '../src/models/Attendance';
import { Department } from '../src/models/Department';
import { Designation } from '../src/models/Designation';
import { Employee } from '../src/models/Employee';

jest.setTimeout(60000);

function makeToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET || 'paypilot-dev-secret', { expiresIn: '1h' });
}

describe('Workforce Management API (Departments, Employees, Hierarchy & Isolation)', () => {
  let mongoServer: MongoMemoryServer;

  const companyAHr = makeToken({ userId: 'hr-a', companyId: 'company-a', role: 'HR_MANAGER' });
  const companyBHr = makeToken({ userId: 'hr-b', companyId: 'company-b', role: 'HR_MANAGER' });
  const companyAEmp = makeToken({ userId: 'emp-a', companyId: 'company-a', role: 'EMPLOYEE' });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await Attendance.deleteMany({});
    await Employee.deleteMany({});
    await Designation.deleteMany({});
    await Department.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('supports department CRUD, syncs employee names on rename, and enforces active-only safe delete', async () => {
    // 1. Create Engineering
    const createRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering', code: 'ENG-01', description: 'Product engineering' });
    expect(createRes.status).toBe(201);
    const deptId: string = createRes.body.department.id;

    // Duplicate in same company -> 409
    const dupRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering' });
    expect(dupRes.status).toBe(409);

    // Same name in another company -> allowed (201)
    const otherDeptRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyBHr}`)
      .send({ name: 'Engineering' });
    expect(otherDeptRes.status).toBe(201);

    // Add active employee assigned to Engineering
    const empRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Arjun Menon',
        email: 'arjun@companya.com',
        departmentId: deptId,
        designation: 'Lead Engineer',
      });
    expect(empRes.status).toBe(201);
    const empId: string = empRes.body.employee.id;

    // GET /departments shows live employeeCount = 1
    const listRes = await request(app)
      .get('/departments')
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.departments).toHaveLength(1);
    expect(listRes.body.departments[0].employeeCount).toBe(1);

    // Rename department -> syncs employee.department
    const renameRes = await request(app)
      .patch(`/departments/${deptId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Platform Engineering' });
    expect(renameRes.status).toBe(200);

    const profileRes = await request(app)
      .get(`/employees/${empId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(profileRes.body.employee.department).toBe('Platform Engineering');

    // Safe delete blocked while active employee exists (409)
    const blockedDelete = await request(app)
      .delete(`/departments/${deptId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(blockedDelete.status).toBe(409);

    // Deactivate employee -> department delete succeeds (200)
    const deactRes = await request(app)
      .patch(`/employees/${empId}/deactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.employee.status).toBe('INACTIVE');

    const okDelete = await request(app)
      .delete(`/departments/${deptId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(okDelete.status).toBe(200);
  });

  it('creates employees with department & manager hierarchy, supports profile, search, and filters', async () => {
    const engRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering', code: 'ENG' });
    const salesRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Sales', code: 'SLS' });
    const engId: string = engRes.body.department.id;
    const salesId: string = salesRes.body.department.id;

    // Create manager (Arjun)
    const mgrRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Arjun Menon',
        email: 'arjun@companya.com',
        departmentId: engId,
        designation: 'Tech Lead',
        phone: '9876543210',
        joiningDate: '2026-01-15',
      });
    expect(mgrRes.status).toBe(201);
    expect(mgrRes.body.employee.employeeCode).toBe('EMP-001');
    const arjunId: string = mgrRes.body.employee.id;

    // Create direct reports under Arjun
    const sarahRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Sarah Thomas',
        email: 'sarah@companya.com',
        departmentId: engId,
        designation: 'Software Engineer',
        reportingManagerId: arjunId,
      });
    expect(sarahRes.status).toBe(201);
    const sarahId: string = sarahRes.body.employee.id;

    await request(app).post('/employees').set('Authorization', `Bearer ${companyAHr}`).send({
      name: 'Rahul Nair',
      email: 'rahul@companya.com',
      departmentId: salesId,
      designation: 'Account Executive',
    });

    // Manager profile includes directReports
    const arjunProfile = await request(app)
      .get(`/employees/${arjunId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(arjunProfile.status).toBe(200);
    expect(arjunProfile.body.department.name).toBe('Engineering');
    expect(arjunProfile.body.reportingManager).toBeNull();
    expect(arjunProfile.body.directReports).toHaveLength(1);
    expect(arjunProfile.body.directReports[0].id).toBe(sarahId);

    // Report profile includes reportingManager
    const sarahProfile = await request(app)
      .get(`/employees/${sarahId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(sarahProfile.body.reportingManager.id).toBe(arjunId);

    // Search & filters
    const searchRes = await request(app)
      .get('/employees?search=sarah')
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(searchRes.body.employees).toHaveLength(1);
    expect(searchRes.body.employees[0].name).toBe('Sarah Thomas');

    const deptFilter = await request(app)
      .get(`/employees?departmentId=${engId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(deptFilter.body.employees).toHaveLength(2);

    // Deactivate Sarah and filter by INACTIVE
    await request(app)
      .patch(`/employees/${sarahId}/deactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);

    const inactiveFilter = await request(app)
      .get('/employees?status=INACTIVE')
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(inactiveFilter.body.employees).toHaveLength(1);
    expect(inactiveFilter.body.employees[0].id).toBe(sarahId);
  });

  it('validates employee updates, reporting manager constraints, and soft deactivation/reactivation', async () => {
    const deptRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering' });
    const deptId: string = deptRes.body.department.id;

    const aRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Arjun',
        email: 'arjun@companya.com',
        departmentId: deptId,
        designation: 'Engineer',
      });
    const bRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Meera',
        email: 'meera@companya.com',
        departmentId: deptId,
        designation: 'QA',
      });
    const arjunId: string = aRes.body.employee.id;
    const meeraId: string = bRes.body.employee.id;

    // Self-manager blocked (400)
    const selfMgr = await request(app)
      .patch(`/employees/${arjunId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ reportingManagerId: arjunId });
    expect(selfMgr.status).toBe(400);

    // Deactivate Meera -> duplicate deactivate returns 409
    const deact1 = await request(app)
      .patch(`/employees/${meeraId}/deactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(deact1.status).toBe(200);
    expect(deact1.body.employee.status).toBe('INACTIVE');

    const deact2 = await request(app)
      .patch(`/employees/${meeraId}/deactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(deact2.status).toBe(409);

    // Assigning inactive manager blocked (400)
    const inactiveMgr = await request(app)
      .patch(`/employees/${arjunId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ reportingManagerId: meeraId });
    expect(inactiveMgr.status).toBe(400);

    // Reactivate Meera -> duplicate reactivate returns 409
    const react1 = await request(app)
      .patch(`/employees/${meeraId}/reactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(react1.status).toBe(200);
    expect(react1.body.employee.status).toBe('ACTIVE');

    const react2 = await request(app)
      .patch(`/employees/${meeraId}/reactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(react2.status).toBe(409);

    // Update succeeds once manager is active
    const patchRes = await request(app)
      .patch(`/employees/${arjunId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ designation: 'Senior Engineer', reportingManagerId: meeraId });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.employee.designation).toBe('Senior Engineer');
    expect(patchRes.body.employee.reportingManagerId).toBe(meeraId);
    expect(patchRes.body.employee.reportingManagerName).toBe('Meera');

    // Clear reporting manager
    const clearMgr = await request(app)
      .patch(`/employees/${arjunId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ reportingManagerId: '' });
    expect(clearMgr.status).toBe(200);
    expect(clearMgr.body.employee.reportingManagerId).toBeUndefined();
  });

  it('strictly isolates departments and employees between companies and blocks EMPLOYEE mutations', async () => {
    const deptA = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering' });
    const deptAId: string = deptA.body.department.id;

    const empA = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Arjun',
        email: 'arjun@companya.com',
        departmentId: deptAId,
        designation: 'Engineer',
      });
    const empAId: string = empA.body.employee.id;

    const deptB = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyBHr}`)
      .send({ name: 'Operations' });
    const deptBId: string = deptB.body.department.id;

    // Company B HR sees only its own data
    const bDepts = await request(app)
      .get('/departments')
      .set('Authorization', `Bearer ${companyBHr}`);
    expect(bDepts.body.departments).toHaveLength(1);
    expect(bDepts.body.departments[0].name).toBe('Operations');

    const bEmps = await request(app).get('/employees').set('Authorization', `Bearer ${companyBHr}`);
    expect(bEmps.body.employees).toHaveLength(0);

    // Company B HR gets 404 on Company A resources
    expect(
      (await request(app).get(`/employees/${empAId}`).set('Authorization', `Bearer ${companyBHr}`))
        .status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch(`/employees/${empAId}`)
          .set('Authorization', `Bearer ${companyBHr}`)
          .send({ designation: 'Hacked' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch(`/employees/${empAId}/deactivate`)
          .set('Authorization', `Bearer ${companyBHr}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/departments/${deptAId}`)
          .set('Authorization', `Bearer ${companyBHr}`)
      ).status,
    ).toBe(404);

    // Cross-company manager assignment blocked (404)
    const crossMgr = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyBHr}`)
      .send({
        name: 'Bob',
        email: 'bob@companyb.com',
        departmentId: deptBId,
        designation: 'Ops',
        reportingManagerId: empAId,
      });
    expect(crossMgr.status).toBe(404);

    // EMPLOYEE role cannot create/update/deactivate
    expect(
      (
        await request(app)
          .post('/departments')
          .set('Authorization', `Bearer ${companyAEmp}`)
          .send({ name: 'Secret' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/employees/${empAId}/deactivate`)
          .set('Authorization', `Bearer ${companyAEmp}`)
      ).status,
    ).toBe(403);
  });

  it('supports designation CRUD, syncs employee titles on rename, enforces safe delete, and isolates tenants', async () => {
    const deptRes = await request(app)
      .post('/departments')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ name: 'Engineering' });
    const deptId: string = deptRes.body.department.id;

    // Create designation in Company A
    const createRes = await request(app)
      .post('/designations')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ title: 'Software Engineer', code: 'SWE', level: 'L2' });
    expect(createRes.status).toBe(201);
    const desigId: string = createRes.body.designation.id;

    // Duplicate in same company -> 409
    const dupRes = await request(app)
      .post('/designations')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ title: 'software engineer' });
    expect(dupRes.status).toBe(409);

    // Same title allowed in Company B -> 201
    const otherRes = await request(app)
      .post('/designations')
      .set('Authorization', `Bearer ${companyBHr}`)
      .send({ title: 'Software Engineer' });
    expect(otherRes.status).toBe(201);

    // Assign designationId when creating employee
    const empRes = await request(app)
      .post('/employees')
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({
        name: 'Arjun',
        email: 'arjun@companya.com',
        departmentId: deptId,
        designationId: desigId,
      });
    expect(empRes.status).toBe(201);
    expect(empRes.body.employee.designation).toBe('Software Engineer');
    expect(empRes.body.employee.designationId).toBe(desigId);
    const empId: string = empRes.body.employee.id;

    // List shows live employeeCount = 1
    const listRes = await request(app)
      .get('/designations')
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.designations).toHaveLength(1);
    expect(listRes.body.designations[0].employeeCount).toBe(1);

    // Rename designation -> syncs employee.designation
    const renameRes = await request(app)
      .patch(`/designations/${desigId}`)
      .set('Authorization', `Bearer ${companyAHr}`)
      .send({ title: 'Senior Software Engineer', level: 'L3' });
    expect(renameRes.status).toBe(200);

    const profileRes = await request(app)
      .get(`/employees/${empId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(profileRes.body.employee.designation).toBe('Senior Software Engineer');

    // Cross-company delete blocked (404)
    const crossDelete = await request(app)
      .delete(`/designations/${desigId}`)
      .set('Authorization', `Bearer ${companyBHr}`);
    expect(crossDelete.status).toBe(404);

    // Safe delete blocked while active employee holds designation (409)
    const blockedDelete = await request(app)
      .delete(`/designations/${desigId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(blockedDelete.status).toBe(409);

    // Deactivate employee -> designation delete succeeds (200)
    await request(app)
      .patch(`/employees/${empId}/deactivate`)
      .set('Authorization', `Bearer ${companyAHr}`);

    const okDelete = await request(app)
      .delete(`/designations/${desigId}`)
      .set('Authorization', `Bearer ${companyAHr}`);
    expect(okDelete.status).toBe(200);
  });
});
