import { Router } from 'express';
import {
  generatePayrollHandler,
  listPayrollHandler,
  upsertSalaryStructureHandler,
} from '../controllers/payroll.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use('/salary-structures', requireAuth);
router.use('/payroll', requireAuth);

router.post(
  '/salary-structures',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  upsertSalaryStructureHandler,
);

router.post(
  '/payroll/generate',
  requireRole('COMPANY_ADMIN', 'FINANCE_MANAGER'),
  generatePayrollHandler,
);

router.get(
  '/payroll',
  requireRole('COMPANY_ADMIN', 'FINANCE_MANAGER', 'HR_MANAGER'),
  listPayrollHandler,
);

export default router;
