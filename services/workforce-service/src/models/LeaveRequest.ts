import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { LEAVE_REQUEST_STATUSES, type LeaveRequestStatus } from '@paypilot/shared';

export interface LeaveRequestDocument extends Document {
  companyId: string;
  employeeId: Types.ObjectId;
  leaveTypeId: Types.ObjectId;
  leaveTypeName: string;
  leaveTypeCode: string;
  isPaid: boolean;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  reason: string;
  status: LeaveRequestStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewerComment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRequestSchema = new Schema<LeaveRequestDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    leaveTypeId: { type: Schema.Types.ObjectId, ref: 'LeaveType', required: true },
    leaveTypeName: { type: String, required: true, trim: true },
    leaveTypeCode: { type: String, required: true, trim: true },
    isPaid: { type: Boolean, required: true },
    startDate: { type: String, required: true, trim: true },
    endDate: { type: String, required: true, trim: true },
    totalDays: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: LEAVE_REQUEST_STATUSES,
      default: 'PENDING',
    },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
    reviewerComment: { type: String, trim: true },
  },
  { timestamps: true },
);

leaveRequestSchema.index({ companyId: 1, employeeId: 1, createdAt: -1 });
leaveRequestSchema.index({ companyId: 1, status: 1, startDate: 1 });

export const LeaveRequest = mongoose.model<LeaveRequestDocument>(
  'LeaveRequest',
  leaveRequestSchema,
);
