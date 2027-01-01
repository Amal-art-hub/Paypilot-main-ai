import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { hashPassword } from '../utils/password';

// creates the platform super admin once if not already present (idempotent)
export async function ensureSuperAdmin(): Promise<void> {
  const email = (process.env.PLATFORM_ADMIN_EMAIL || 'superadmin@paypilot.ai').trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_PASSWORD || 'SuperAdmin@123';
  const name = (process.env.PLATFORM_ADMIN_NAME || 'PayPilot Platform Admin').trim();

  const existing = await User.findOne({ $or: [{ email }, { role: 'SUPER_ADMIN' }] });
  if (existing) {
    return;
  }

  const passwordHash = await hashPassword(password);
  await User.create({
    name,
    email,
    passwordHash,
    role: 'SUPER_ADMIN',
    isVerified: true,
    isActive: true,
    mustChangePassword: false,
  });

  console.log(`[identity-service] Seeded Platform SUPER_ADMIN: ${email}`);
}

// allows manual execution via: npm run seed:super-admin -w services/identity-service
if (require.main === module) {
  const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/paypilot_identity';
  mongoose
    .connect(MONGO_URI)
    .then(async () => {
      await ensureSuperAdmin();
      await mongoose.disconnect();
      console.log('[identity-service] Super Admin seed complete.');
    })
    .catch((err) => {
      console.error('[identity-service] Super Admin seed failed:', err);
      process.exit(1);
    });
}
