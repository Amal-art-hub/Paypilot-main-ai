import { Router } from 'express';
import {
  createEmployeeHandler,
  listAttendanceHandler,
  listEmployeesHandler,
  recordAttendanceHandler,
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

router.post('/attendance', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), recordAttendanceHandler);
router.get(
  '/attendance',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listAttendanceHandler,
);

export default router;
