import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app';
import { Company } from '../src/models/Company';
import { User } from '../src/models/User';
import * as mailer from '../src/utils/mailer';

jest.setTimeout(60000);

describe('Identity API (/auth/register, /auth/verify-otp, /auth/resend-otp & /auth/login)', () => {
  let mongoServer: MongoMemoryServer;
  let sendOtpSpy: jest.SpyInstance;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  beforeEach(() => {
    sendOtpSpy = jest.spyOn(mailer, 'sendOtpEmail').mockResolvedValue(undefined);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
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

  async function registerAndCaptureOtp(): Promise<string> {
    const registerRes = await request(app).post('/auth/register').send(validRegistration);
    expect(registerRes.status).toBe(201);
    return sendOtpSpy.mock.calls.at(-1)?.[1] as string;
  }

  it('POST /auth/register returns 201 and sends verification OTP', async () => {
    const res = await request(app).post('/auth/register').send(validRegistration);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeUndefined();
    expect(res.body).toEqual({
      message: 'Verification OTP sent to your email',
      email: 'amal@acme.com',
      expiresInSeconds: 600,
    });
    expect(sendOtpSpy).toHaveBeenCalledWith('amal@acme.com', expect.stringMatching(/^\d{6}$/));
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

  it('POST /auth/verify-otp returns 400 on wrong OTP', async () => {
    await registerAndCaptureOtp();

    const res = await request(app).post('/auth/verify-otp').send({
      email: 'amal@acme.com',
      otp: '000000',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /auth/verify-otp returns 200 and a JWT token for valid OTP', async () => {
    const otp = await registerAndCaptureOtp();

    const res = await request(app).post('/auth/verify-otp').send({
      email: 'amal@acme.com',
      otp,
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Amal',
      email: 'amal@acme.com',
      role: 'COMPANY_ADMIN',
    });
  });

  it('POST /auth/resend-otp sends a fresh OTP that verifies the account', async () => {
    await registerAndCaptureOtp();

    const resendRes = await request(app).post('/auth/resend-otp').send({ email: 'amal@acme.com' });
    expect(resendRes.status).toBe(200);

    const latestOtp = sendOtpSpy.mock.calls.at(-1)?.[1] as string;
    const verifyRes = await request(app).post('/auth/verify-otp').send({
      email: 'amal@acme.com',
      otp: latestOtp,
    });

    expect(verifyRes.status).toBe(200);
    expect(typeof verifyRes.body.token).toBe('string');
  });

  it('POST /auth/login returns 403 before OTP verification', async () => {
    await registerAndCaptureOtp();

    const res = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /auth/login returns 200 on valid credentials after OTP verification', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const res = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('amal@acme.com');
  });

  it('POST /auth/login returns 401 on wrong password', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const res = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
