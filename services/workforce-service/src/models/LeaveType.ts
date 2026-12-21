import mongoose, { Schema, type Document } from 'mongoose';

export interface LeaveTypeDocument extends Document {
  companyId: string;
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const leaveTypeSchema = new Schema<LeaveTypeDocument>(
  {
    companyId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    annualQuota: { type: Number, required: true, min: 0, max: 365 },
    isPaid: { type: Boolean, default: true },
    description: { type: String, trim: true },
  },
  { timestamps: true },
);

leaveTypeSchema.index({ companyId: 1, name: 1 }, { unique: true });

export const LeaveType = mongoose.model<LeaveTypeDocument>('LeaveType', leaveTypeSchema);
