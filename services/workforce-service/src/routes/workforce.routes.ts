import { Router } from 'express';
import {
  checkInHandler,
  checkOutHandler,
  getMonthlyAttendanceReportHandler,
  listDailyAttendanceHandler,
  syncMonthlyAttendanceForPayrollHandler,
  reviewOvertimeHandler,
} from '../controllers/dailyAttendance.controller';
import {
  createEmployeeHandler,
  deactivateEmployeeHandler,
  getEmployeeByIdHandler,
  getMyEmployeeProfileHandler,
  listAttendanceHandler,
  listEmployeesHandler,
  reactivateEmployeeHandler,
  recordAttendanceHandler,
  updateEmployeeHandler,
} from '../controllers/workforce.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use('/employees', requireAuth);
router.use('/attendance', requireAuth);

router.post('/employees', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), createEmployeeHandler);
router.get(
  '/employees',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listEmployeesHandler,
);

// MUST come before /employees/:id so Express does not treat "me" as an :id parameter!
router.get(
  '/employees/me',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  getMyEmployeeProfileHandler,
);

router.get(
  '/employees/:id',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  getEmployeeByIdHandler,
);

router.post('/attendance', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), recordAttendanceHandler);
router.get(
  '/attendance',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listAttendanceHandler,
);

router.post(
  '/attendance/check-in',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  checkInHandler,
);
router.post(
  '/attendance/check-out',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  checkOutHandler,
);
router.get(
  '/attendance/daily',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  listDailyAttendanceHandler,
);

router.patch(
  '/attendance/daily/:id/overtime',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  reviewOvertimeHandler,
);

router.get(
  '/attendance/monthly-report',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  getMonthlyAttendanceReportHandler,
);
router.post(
  '/attendance/monthly-report/sync',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  syncMonthlyAttendanceForPayrollHandler,
);

router.patch('/employees/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), updateEmployeeHandler);
router.patch(
  '/employees/:id/deactivate',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  deactivateEmployeeHandler,
);
router.patch(
  '/employees/:id/reactivate',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  reactivateEmployeeHandler,
);

export default router;
