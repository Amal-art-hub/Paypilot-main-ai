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
  let sendResetOtpSpy: jest.SpyInstance;
  let sendInviteSpy: jest.SpyInstance;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  beforeEach(() => {
    sendOtpSpy = jest.spyOn(mailer, 'sendOtpEmail').mockResolvedValue(undefined);
    sendResetOtpSpy = jest.spyOn(mailer, 'sendPasswordResetOtpEmail').mockResolvedValue(undefined);
    sendInviteSpy = jest.spyOn(mailer, 'sendUserInviteEmail').mockResolvedValue(undefined);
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

  it('POST /auth/forgot-password returns 404 for unknown email', async () => {
    const res = await request(app).post('/auth/forgot-password').send({
      email: 'unknown@acme.com',
    });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('POST /auth/reset-password returns 400 on invalid reset OTP', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const forgotRes = await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'amal@acme.com' });
    expect(forgotRes.status).toBe(200);

    const resetRes = await request(app).post('/auth/reset-password').send({
      email: 'amal@acme.com',
      otp: '000000',
      newPassword: 'NewPassword456!',
    });

    expect(resetRes.status).toBe(400);
    expect(resetRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /auth/forgot-password & /auth/reset-password updates password and allows login with new password', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const forgotRes = await request(app)
      .post('/auth/forgot-password')
      .send({ email: 'amal@acme.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body).toEqual({
      message: 'Password reset OTP sent to your email',
      expiresInSeconds: 600,
    });

    const resetOtp = sendResetOtpSpy.mock.calls.at(-1)?.[1] as string;
    const resetRes = await request(app).post('/auth/reset-password').send({
      email: 'amal@acme.com',
      otp: resetOtp,
      newPassword: 'NewPassword456!',
    });
    expect(resetRes.status).toBe(200);

    const oldLoginRes = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'NewPassword456!',
    });
    expect(newLoginRes.status).toBe(200);
    expect(typeof newLoginRes.body.token).toBe('string');
  });

  it('POST /auth/users, GET /auth/users & POST /auth/accept-invite complete the team invitation flow', async () => {
    const otp = await registerAndCaptureOtp();
    const verifyRes = await request(app)
      .post('/auth/verify-otp')
      .send({ email: 'amal@acme.com', otp });
    const adminToken: string = verifyRes.body.token;
    const companyId: string = verifyRes.body.user.companyId;

    const createRes = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Priya Menon',
        email: 'priya@acme.com',
        role: 'HR_MANAGER',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.user).toMatchObject({
      companyId,
      name: 'Priya Menon',
      email: 'priya@acme.com',
      role: 'HR_MANAGER',
      isVerified: false,
    });
    expect(sendInviteSpy).toHaveBeenCalledWith(
      'priya@acme.com',
      'HR_MANAGER',
      expect.stringMatching(/^\d{6}$/),
      'Priya Menon',
    );

    const listRes = await request(app)
      .get('/auth/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.users).toHaveLength(2);

    const wrongAcceptRes = await request(app).post('/auth/accept-invite').send({
      email: 'priya@acme.com',
      otp: '000000',
      password: 'HrPassword123!',
    });
    expect(wrongAcceptRes.status).toBe(400);
    expect(wrongAcceptRes.body.error.code).toBe('VALIDATION_ERROR');

    const inviteCode = sendInviteSpy.mock.calls.at(-1)?.[2] as string;
    const acceptRes = await request(app).post('/auth/accept-invite').send({
      email: 'priya@acme.com',
      otp: inviteCode,
      password: 'HrPassword123!',
    });
    expect(acceptRes.status).toBe(200);
    expect(typeof acceptRes.body.token).toBe('string');
    expect(acceptRes.body.user.role).toBe('HR_MANAGER');
    expect(acceptRes.body.user.companyId).toBe(companyId);

    const hrLoginRes = await request(app).post('/auth/login').send({
      email: 'priya@acme.com',
      password: 'HrPassword123!',
    });
    expect(hrLoginRes.status).toBe(200);
    expect(hrLoginRes.body.user.role).toBe('HR_MANAGER');
  });

  it('POST /auth/users returns 403 when called by non-admin (HR_MANAGER)', async () => {
    const otp = await registerAndCaptureOtp();
    const verifyRes = await request(app)
      .post('/auth/verify-otp')
      .send({ email: 'amal@acme.com', otp });
    const adminToken: string = verifyRes.body.token;

    await request(app).post('/auth/users').set('Authorization', `Bearer ${adminToken}`).send({
      name: 'Priya Menon',
      email: 'priya@acme.com',
      role: 'HR_MANAGER',
    });

    const inviteCode = sendInviteSpy.mock.calls.at(-1)?.[2] as string;
    const acceptRes = await request(app).post('/auth/accept-invite').send({
      email: 'priya@acme.com',
      otp: inviteCode,
      password: 'HrPassword123!',
    });
    const hrToken: string = acceptRes.body.token;

    const forbiddenRes = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Rahul',
        email: 'rahul@acme.com',
        role: 'FINANCE_MANAGER',
      });

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    const allowedEmployeeInvite = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Arjun',
        email: 'arjun@acme.com',
        role: 'EMPLOYEE',
      });

    expect(allowedEmployeeInvite.status).toBe(201);
    expect(allowedEmployeeInvite.body.user).toMatchObject({
      companyId: verifyRes.body.user.companyId,
      name: 'Arjun',
      email: 'arjun@acme.com',
      role: 'EMPLOYEE',
      isVerified: false,
    });
  });

  it('POST /auth/refresh issues rotated tokens and rejects reused old refresh tokens', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const loginRes = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const oldRefreshToken: string = loginRes.body.refreshToken;
    expect(typeof oldRefreshToken).toBe('string');

    const refreshRes = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: oldRefreshToken });
    expect(refreshRes.status).toBe(200);
    expect(typeof refreshRes.body.token).toBe('string');
    expect(typeof refreshRes.body.refreshToken).toBe('string');
    expect(refreshRes.body.refreshToken).not.toBe(oldRefreshToken);

    const reuseRes = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: oldRefreshToken });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /auth/logout revokes the refresh token so POST /auth/refresh returns 401', async () => {
    const otp = await registerAndCaptureOtp();
    await request(app).post('/auth/verify-otp').send({ email: 'amal@acme.com', otp });

    const loginRes = await request(app).post('/auth/login').send({
      email: 'amal@acme.com',
      password: 'Password123!',
    });
    const accessToken: string = loginRes.body.token;
    const refreshToken: string = loginRes.body.refreshToken;

    const logoutRes = await request(app)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await request(app).post('/auth/refresh').send({ refreshToken });
    expect(afterLogoutRefresh.status).toBe(401);
    expect(afterLogoutRefresh.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /auth/users/:id/resend-invite rotates invite code, enforces HR EMPLOYEE-only guard (403), and blocks verified users (409)', async () => {
    const otp = await registerAndCaptureOtp();
    const verifyRes = await request(app)
      .post('/auth/verify-otp')
      .send({ email: 'amal@acme.com', otp });
    const adminToken: string = verifyRes.body.token;

    // Invite and activate an HR_MANAGER
    const hrInviteRes = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Priya', email: 'priya@acme.com', role: 'HR_MANAGER' });
    expect(hrInviteRes.status).toBe(201);
    const hrInviteCode = sendInviteSpy.mock.calls.at(-1)?.[2] as string;

    const hrAcceptRes = await request(app)
      .post('/auth/accept-invite')
      .send({ email: 'priya@acme.com', otp: hrInviteCode, password: 'HrPassword123!' });
    expect(hrAcceptRes.status).toBe(200);
    const hrToken: string = hrAcceptRes.body.token;

    // Admin invites a FINANCE_MANAGER (unverified)
    const finInviteRes = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Vikram', email: 'vikram@acme.com', role: 'FINANCE_MANAGER' });
    expect(finInviteRes.status).toBe(201);
    const finUserId: string = finInviteRes.body.user.id;

    // HR cannot resend invite for a FINANCE_MANAGER (403)
    const hrBlockedRes = await request(app)
      .post(`/auth/users/${finUserId}/resend-invite`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(hrBlockedRes.status).toBe(403);
    expect(hrBlockedRes.body.error.code).toBe('FORBIDDEN');

    // Admin resends invite -> rotates code
    const resendRes = await request(app)
      .post(`/auth/users/${finUserId}/resend-invite`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resendRes.status).toBe(200);
    const rotatedCode = sendInviteSpy.mock.calls.at(-1)?.[2] as string;
    expect(rotatedCode).toMatch(/^\d{6}$/);

    // Accept invite succeeds with rotated code
    const finAcceptRes = await request(app)
      .post('/auth/accept-invite')
      .send({ email: 'vikram@acme.com', otp: rotatedCode, password: 'FinPassword123!' });
    expect(finAcceptRes.status).toBe(200);

    // Resending after activation returns 409 Conflict
    const alreadyActiveRes = await request(app)
      .post(`/auth/users/${finUserId}/resend-invite`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(alreadyActiveRes.status).toBe(409);
    expect(alreadyActiveRes.body.error.code).toBe('CONFLICT');
  });
});
