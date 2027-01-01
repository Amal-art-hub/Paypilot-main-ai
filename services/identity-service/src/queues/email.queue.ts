import { Queue, Worker, type Job } from 'bullmq';
import {
  sendCompanyOnboardingEmail,
  sendLeaveReviewedEmail,
  sendUserInviteEmail,
} from '../utils/mailer';

export const EMAIL_QUEUE_NAME = 'paypilot-email-notifications';

export interface UserInviteEmailPayload {
  toEmail: string;
  role: string;
  otpCode: string;
  invitedName: string;
}

export interface LeaveReviewedEmailPayload {
  toEmail: string;
  employeeName: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: 'APPROVED' | 'REJECTED';
  reviewerComment?: string;
}

export interface CompanyOnboardingEmailPayload {
  toEmail: string;
  adminName: string;
  companyName: string;
  plan: string;
  temporaryPassword: string;
}

type EmailJobData =
  | { type: 'USER_INVITE'; payload: UserInviteEmailPayload }
  | { type: 'LEAVE_REVIEWED'; payload: LeaveReviewedEmailPayload }
  | { type: 'COMPANY_ONBOARDING'; payload: CompanyOnboardingEmailPayload };

function getRedisHost(): string {
  return process.env.REDIS_HOST || '127.0.0.1';
}

function getRedisPort(): number {
  return Number(process.env.REDIS_PORT) || 6379;
}

let emailQueue: Queue<EmailJobData> | null = null;
let emailWorker: Worker<EmailJobData> | null = null;

function getEmailQueue(): Queue<EmailJobData> | null {
  if (process.env.NODE_ENV === 'test') return null;

  if (!emailQueue) {
    emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
      connection: {
        host: getRedisHost(),
        port: getRedisPort(),
        connectTimeout: 1500,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    });
    emailQueue.on('error', () => {
      // Handled gracefully during enqueue fallback
    });
  }

  return emailQueue;
}

export async function enqueueInviteEmailJob(payload: UserInviteEmailPayload): Promise<void> {
  const queue = getEmailQueue();
  if (!queue) {
    await sendUserInviteEmail(payload.toEmail, payload.role, payload.otpCode, payload.invitedName);
    return;
  }

  try {
    const job = await queue.add('USER_INVITE', { type: 'USER_INVITE', payload });
    console.log(
      `[identity-service][BullMQ Producer] Queued USER_INVITE job #${job.id} for ${payload.toEmail}`,
    );
  } catch {
    console.warn(
      '[identity-service][BullMQ] Redis unavailable — falling back to direct invite email.',
    );
    await sendUserInviteEmail(payload.toEmail, payload.role, payload.otpCode, payload.invitedName);
  }
}

export async function enqueueCompanyOnboardingEmailJob(
  payload: CompanyOnboardingEmailPayload,
): Promise<void> {
  const queue = getEmailQueue();
  if (!queue) {
    await sendCompanyOnboardingEmail(payload);
    return;
  }

  try {
    const job = await queue.add('COMPANY_ONBOARDING', {
      type: 'COMPANY_ONBOARDING',
      payload,
    });
    console.log(
      `[identity-service][BullMQ Producer] Queued COMPANY_ONBOARDING job #${job.id} for ${payload.toEmail}`,
    );
  } catch {
    console.warn(
      '[identity-service][BullMQ] Redis unavailable — falling back to direct onboarding email.',
    );
    await sendCompanyOnboardingEmail(payload);
  }
}

export function startEmailWorker(): void {
  if (process.env.NODE_ENV === 'test' || emailWorker) return;

  emailWorker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailJobData>) => {
      console.log(
        `[identity-service][BullMQ Worker] Processing job #${job.id} (${job.data.type})...`,
      );

      if (job.data.type === 'USER_INVITE') {
        const p = job.data.payload;
        await sendUserInviteEmail(p.toEmail, p.role, p.otpCode, p.invitedName);
      } else if (job.data.type === 'LEAVE_REVIEWED') {
        await sendLeaveReviewedEmail(job.data.payload);
      } else if (job.data.type === 'COMPANY_ONBOARDING') {
        await sendCompanyOnboardingEmail(job.data.payload);
      }
    },
    {
      connection: {
        host: getRedisHost(),
        port: getRedisPort(),
        maxRetriesPerRequest: null,
      },
      concurrency: 5,
    },
  );

  emailWorker.on('completed', (job) => {
    console.log(`[identity-service][BullMQ Worker] Completed job #${job.id} (${job.data.type})`);
  });

  emailWorker.on('failed', (job, err) => {
    console.error(`[identity-service][BullMQ Worker] Job #${job?.id} failed: ${err.message}`);
  });

  emailWorker.on('error', (err) => {
    console.warn(`[identity-service][BullMQ Worker] Redis connection error: ${err.message}`);
  });

  console.log(`[identity-service][BullMQ Worker] Listening on queue "${EMAIL_QUEUE_NAME}"`);
}
