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
