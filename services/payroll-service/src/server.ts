import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app';

const PORT = Number(process.env.PORT) || 4003;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/paypilot_payroll';

async function start(): Promise<void> {
  await mongoose.connect(MONGO_URI);
  app.listen(PORT, () => {
    console.log('[payroll-service] running on http://localhost:' + PORT);
  });
}

start().catch((err) => {
  console.error('[payroll-service] failed to start:', err);
  process.exit(1);
});
