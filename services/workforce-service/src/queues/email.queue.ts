import { Queue } from 'bullmq';

export const EMAIL_QUEUE_NAME = 'paypilot-email-notifications';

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

type WorkforceEmailJobData = {
  type: 'LEAVE_REVIEWED';
  payload: LeaveReviewedEmailPayload;
};

let emailQueue: Queue<WorkforceEmailJobData> | null = null;

function getEmailQueue(): Queue<WorkforceEmailJobData> | null {
  if (process.env.NODE_ENV === 'test') return null;

  if (!emailQueue) {
    emailQueue = new Queue<WorkforceEmailJobData>(EMAIL_QUEUE_NAME, {
      connection: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: Number(process.env.REDIS_PORT) || 6379,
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
      // Handled gracefully when Redis is offline
    });
  }

  return emailQueue;
}

export async function enqueueLeaveReviewedEmailJob(
  payload: LeaveReviewedEmailPayload,
): Promise<void> {
  const queue = getEmailQueue();
  if (!queue) return;

  try {
    const job = await queue.add('LEAVE_REVIEWED', { type: 'LEAVE_REVIEWED', payload });
    console.log(
      `[workforce-service][BullMQ Producer] Queued LEAVE_REVIEWED job #${job.id} for ${payload.toEmail}`,
    );
  } catch {
    console.warn('[workforce-service][BullMQ] Redis unavailable — skipping async leave email.');
  }
}
