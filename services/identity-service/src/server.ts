import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app';
import { startEmailWorker } from './queues/email.queue';
import { ensureSuperAdmin } from './scripts/seedSuperAdmin';

const PORT = Number(process.env.PORT) || 4001;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/paypilot_identity';

async function start(): Promise<void> {
  await mongoose.connect(MONGO_URI);
  await ensureSuperAdmin();
  startEmailWorker();
  app.listen(PORT, () => {
    console.log('[identity-service] running on http://localhost:' + PORT);
  });
}

start().catch((err) => {
  console.error('[identity-service] failed to start:', err);
  process.exit(1);
});
