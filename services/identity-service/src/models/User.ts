import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { ROLES, type Role } from '@paypilot/shared';

export interface UserDocument extends Document {
  companyId?: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isVerified: boolean;
  isActive: boolean;
  mustChangePassword: boolean;
  otpHash?: string;
  otpExpiresAt?: Date;
  resetOtpHash?: string;
  resetOtpExpiresAt?: Date;
  refreshTokenHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: false, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: 'COMPANY_ADMIN' },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    otpHash: { type: String },
    otpExpiresAt: { type: Date },
    refreshTokenHash: { type: String },
    resetOtpHash: { type: String },
    resetOtpExpiresAt: { type: Date },
  },
  { timestamps: true },
);

export const User = mongoose.model<UserDocument>('User', userSchema);
