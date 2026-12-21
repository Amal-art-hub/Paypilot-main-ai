import { Router } from 'express';
import {
  createLeaveTypeHandler,
  deleteLeaveTypeHandler,
  listLeaveTypesHandler,
  seedDefaultLeaveTypesHandler,
  updateLeaveTypeHandler,
} from '../controllers/leave.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get(
  '/types',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  listLeaveTypesHandler,
);
router.post('/types', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), createLeaveTypeHandler);
router.post(
  '/types/seed-defaults',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  seedDefaultLeaveTypesHandler,
);
router.patch('/types/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), updateLeaveTypeHandler);
router.delete('/types/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), deleteLeaveTypeHandler);

export default router;
