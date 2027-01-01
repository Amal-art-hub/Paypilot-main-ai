import nodemailer from 'nodemailer';

export async function sendOtpEmail(toEmail: string, otpCode: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (process.env.NODE_ENV !== 'production' || !host || !user || !pass) {
    console.log('');
    console.log('==================================================');
    console.log(`[identity-service] OTP for ${toEmail}: ${otpCode}`);
    console.log('==================================================');
    console.log('');
  }

  if (!host || !user || !pass) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: toEmail,
    subject: 'PayPilot AI — Verify your company account',
    text: `Your PayPilot verification OTP is: ${otpCode}. It expires in 10 minutes.`,
    html: `<p>Your PayPilot verification OTP is: <strong>${otpCode}</strong></p><p>It expires in 10 minutes.</p>`,
  });
}

export async function sendPasswordResetOtpEmail(toEmail: string, otpCode: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (process.env.NODE_ENV !== 'production' || !host || !user || !pass) {
    console.log('');
    console.log('==================================================');
    console.log(`[identity-service] Password Reset OTP for ${toEmail}: ${otpCode}`);
    console.log('==================================================');
    console.log('');
  }

  if (!host || !user || !pass) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: toEmail,
    subject: 'PayPilot AI — Reset your password',
    text: `Your PayPilot password reset OTP is: ${otpCode}. It expires in 10 minutes.`,
    html: `<p>Your PayPilot password reset OTP is: <strong>${otpCode}</strong></p><p>It expires in 10 minutes.</p>`,
  });
}

export async function sendUserInviteEmail(
  toEmail: string,
  role: string,
  otpCode: string,
  invitedName: string,
): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const activateUrl = `http://localhost:5173/accept-invite?email=${encodeURIComponent(toEmail)}`;

  if (process.env.NODE_ENV !== 'production' || !host || !user || !pass) {
    console.log('');
    console.log('==================================================');
    console.log(`[identity-service] Invite for ${invitedName} (${toEmail}) as ${role}`);
    console.log(`[identity-service] Invite Code: ${otpCode}`);
    console.log(`[identity-service] Activate URL: ${activateUrl}`);
    console.log('==================================================');
    console.log('');
  }

  if (!host || !user || !pass) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: toEmail,
    subject: `PayPilot AI — You're invited as ${role}`,
    text: `Hi ${invitedName}, you've been invited to PayPilot AI as ${role}. Your 6-digit invite code is ${otpCode} (valid for 24 hours). Activate here: ${activateUrl}`,
    html: `<p>Hi <strong>${invitedName}</strong>,</p><p>You have been invited to PayPilot AI as <strong>${role}</strong>.</p><p>Your 6-digit invite code is: <strong>${otpCode}</strong> (expires in 24 hours).</p><p><a href="${activateUrl}">Activate your account</a></p>`,
  });
}

export async function sendLeaveReviewedEmail(params: {
  toEmail: string;
  employeeName: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: 'APPROVED' | 'REJECTED';
  reviewerComment?: string;
}): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (process.env.NODE_ENV !== 'production' || !host || !user || !pass) {
    console.log('');
    console.log('==================================================');
    console.log(
      `[identity-service][Async Email] Leave ${params.status} for ${params.employeeName} (${params.toEmail})`,
    );
    console.log(
      `[identity-service][Async Email] ${params.leaveTypeName}: ${params.startDate} -> ${params.endDate} (${params.totalDays}d)`,
    );
    if (params.reviewerComment) {
      console.log(`[identity-service][Async Email] HR Note: ${params.reviewerComment}`);
    }
    console.log('==================================================');
    console.log('');
  }

  if (!host || !user || !pass) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  const dateText =
    params.startDate === params.endDate
      ? params.startDate
      : `${params.startDate} to ${params.endDate}`;

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: params.toEmail,
    subject: `PayPilot AI — Your ${params.leaveTypeName} was ${params.status}`,
    text: `Hi ${params.employeeName}, your ${params.totalDays}-day ${params.leaveTypeName} (${dateText}) was ${params.status}.${params.reviewerComment ? ` HR Note: ${params.reviewerComment}` : ''}`,
    html: `<p>Hi <strong>${params.employeeName}</strong>,</p><p>Your ${params.totalDays}-day <strong>${params.leaveTypeName}</strong> (${dateText}) has been <strong>${params.status}</strong>.</p>${params.reviewerComment ? `<p><strong>HR Note:</strong> ${params.reviewerComment}</p>` : ''}`,
  });
}

export async function sendCompanyOnboardingEmail(params: {
  toEmail: string;
  adminName: string;
  companyName: string;
  plan: string;
  temporaryPassword: string;
}): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const loginUrl = 'http://localhost:5173/login';

  if (process.env.NODE_ENV !== 'production' || !host || !user || !pass) {
    console.log('');
    console.log('==================================================');
    console.log(
      `[identity-service][Onboarding Email] Welcome ${params.companyName} (${params.plan} Plan)`,
    );
    console.log(
      `[identity-service][Onboarding Email] Admin: ${params.adminName} (${params.toEmail})`,
    );
    console.log(
      `[identity-service][Onboarding Email] Temporary Password: ${params.temporaryPassword}`,
    );
    console.log(`[identity-service][Onboarding Email] Login URL: ${loginUrl}`);
    console.log('==================================================');
    console.log('');
  }

  if (!host || !user || !pass) {
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || user,
    to: params.toEmail,
    subject: `Welcome to PayPilot AI — ${params.companyName} Workspace Ready`,
    text: `Hi ${params.adminName}, your organization "${params.companyName}" (${params.plan} Plan) has been onboarded to PayPilot AI. Sign in at ${loginUrl} with email ${params.toEmail} and temporary password: ${params.temporaryPassword}. You will be prompted to change this password on first login.`,
    html: `<p>Hi <strong>${params.adminName}</strong>,</p><p>Your organization <strong>${params.companyName}</strong> (${params.plan} Plan) has been provisioned on PayPilot AI.</p><p><strong>Official Email:</strong> ${params.toEmail}<br/><strong>Temporary Password:</strong> <code>${params.temporaryPassword}</code></p><p>For security, you will be required to set a new password upon your first sign-in.</p><p><a href="${loginUrl}">Sign in to PayPilot AI</a></p>`,
  });
}
