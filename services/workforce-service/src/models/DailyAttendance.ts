import mongoose, { Schema, type Document, type Types } from 'mongoose';

export const DAILY_ATTENDANCE_STATUSES = [
  'PRESENT',
  'HALF_DAY',
  'ON_LEAVE',
  'UNPAID_LEAVE',
  'ABSENT',
] as const;

export type DailyAttendanceStatus = (typeof DAILY_ATTENDANCE_STATUSES)[number];

export const OVERTIME_STATUSES = ['NONE', 'PENDING', 'APPROVED', 'REJECTED'] as const;
export type OvertimeStatus = (typeof OVERTIME_STATUSES)[number];

export interface DailyAttendanceDocument extends Document {
  companyId: string;
  employeeId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  checkInAt?: Date;
  checkOutAt?: Date;
  workingHours: number;
  lateMinutes: number;
  isLate: boolean;
  overtimeHours: number;
  overtimeStatus: OvertimeStatus;
  overtimeReviewedBy?: string;
  overtimeReviewNote?: string;
  status: DailyAttendanceStatus;
  leaveRequestId?: Types.ObjectId;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const dailyAttendanceSchema = new Schema<DailyAttendanceDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    date: { type: String, required: true, trim: true },
    checkInAt: { type: Date },
    checkOutAt: { type: Date },
    workingHours: { type: Number, default: 0, min: 0 },
    lateMinutes: { type: Number, default: 0, min: 0 },
    isLate: { type: Boolean, default: false },
    overtimeHours: { type: Number, default: 0, min: 0 },
    overtimeStatus: {
      type: String,
      enum: OVERTIME_STATUSES,
      default: 'NONE',
    },
    overtimeReviewedBy: { type: String, trim: true },
    overtimeReviewNote: { type: String, trim: true },
    status: {
      type: String,
      enum: DAILY_ATTENDANCE_STATUSES,
      default: 'PRESENT',
    },
    leaveRequestId: { type: Schema.Types.ObjectId },
    note: { type: String, trim: true },
  },
  { timestamps: true },
);

dailyAttendanceSchema.index({ companyId: 1, employeeId: 1, date: 1 }, { unique: true });
dailyAttendanceSchema.index({ companyId: 1, date: -1 });

export const DailyAttendance = mongoose.model<DailyAttendanceDocument>(
  'DailyAttendance',
  dailyAttendanceSchema,
);
