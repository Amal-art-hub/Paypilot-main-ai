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
