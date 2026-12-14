import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface AttendanceDocument extends Document {
  companyId: string;
  employeeId: Types.ObjectId;
  month: string;
  workingDays: number;
  presentDays: number;
  overtimeHours: number;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSchema = new Schema<AttendanceDocument>(
  {
    companyId: { type: String, required: true, index: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    month: { type: String, required: true, trim: true },
    workingDays: { type: Number, required: true, min: 1 },
    presentDays: { type: Number, required: true, min: 0 },
    overtimeHours: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

attendanceSchema.index({ companyId: 1, employeeId: 1, month: 1 }, { unique: true });

export const Attendance = mongoose.model<AttendanceDocument>('Attendance', attendanceSchema);
