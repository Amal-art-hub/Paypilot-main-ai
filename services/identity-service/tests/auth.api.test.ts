import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app';
import { Company } from '../src/models/Company';
import { User } from '../src/models/User';

jest.setTimeout(60000);

describe('Identity API (/auth/register & /auth/login)', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterEach(async () => {
    await User.deleteMany({});
    await Company.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  const validRegistration = {
    companyName: 'Acme Payroll Pvt Ltd',
    adminName: 'Amal',
    email: 'amal@acme.com',
    password: 'Password123!',
  };

  it('POST /auth/register returns 201 and a JWT token', async () => {
    const res = await request(app).post('/auth/register').send(validRegistration);

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Amal',
      email: 'amal@acme.com',
      role: 'COMPANY_ADMIN',
    });
  });

  it('POST /auth/register returns 400 when validation fails', async () => {
    const res = await request(app).post('/auth/register').send({
      companyName: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /auth/register returns 409 on duplicate email', async () => {
    await request(app).post('/auth/register').send(validRegistration);
    const duplicateRes = await request(app).post('/auth/register').send(validRegistration);

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error.code).toBe('CONFLICT');
  });

  it('POST /auth/login returns 200 on valid credentials', async () => {
    await request(app).post('/auth/register').send(validRegistration);

    const res = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('amal@acme.com');
  });

  it('POST /auth/login returns 401 on wrong password', async () => {
    await request(app).post('/auth/register').send(validRegistration);

    const res = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
