import { Router } from 'express';
import {
  applyForLeaveHandler,
  approveLeaveRequestHandler,
  cancelLeaveRequestHandler,
  createLeaveTypeHandler,
  deleteLeaveTypeHandler,
  getLeaveBalancesHandler,
  listLeaveRequestsHandler,
  listLeaveTypesHandler,
  rejectLeaveRequestHandler,
  seedDefaultLeaveTypesHandler,
  updateLeaveTypeHandler,
} from '../controllers/leave.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

// Leave Categories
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

// Leave Balances & Applications
router.get(
  '/balance',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  getLeaveBalancesHandler,
);
router.post(
  '/',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  applyForLeaveHandler,
);
router.get(
  '/',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  listLeaveRequestsHandler,
);
router.patch(
  '/:id/cancel',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'EMPLOYEE'),
  cancelLeaveRequestHandler,
);

// HR Leave Approval / Rejection
router.patch(
  '/:id/approve',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  approveLeaveRequestHandler,
);
router.patch('/:id/reject', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), rejectLeaveRequestHandler);

export default router;
