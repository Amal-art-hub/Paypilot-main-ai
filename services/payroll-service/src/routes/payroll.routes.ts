import { Router } from 'express';
import {
  approveSalaryRevisionHandler,
  createSalaryRevisionHandler,
  generatePayrollHandler,
  getEmployeeSalaryHandler,
  listPayrollHandler,
  listSalaryRevisionsHandler,
  listSalaryStructuresHandler,
  rejectSalaryRevisionHandler,
  upsertSalaryStructureHandler,
} from '../controllers/payroll.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use('/salary-structures', requireAuth);
router.use('/salary-revisions', requireAuth);
router.use('/payroll', requireAuth);

router.post(
  '/salary-structures',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  upsertSalaryStructureHandler,
);
router.get(
  '/salary-structures',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listSalaryStructuresHandler,
);
router.get(
  '/salary-structures/:employeeId',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  getEmployeeSalaryHandler,
);

router.post(
  '/salary-revisions',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  createSalaryRevisionHandler,
);
router.get(
  '/salary-revisions',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listSalaryRevisionsHandler,
);
router.patch(
  '/salary-revisions/:id/approve',
  requireRole('COMPANY_ADMIN', 'FINANCE_MANAGER'),
  approveSalaryRevisionHandler,
);
router.patch(
  '/salary-revisions/:id/reject',
  requireRole('COMPANY_ADMIN', 'FINANCE_MANAGER'),
  rejectSalaryRevisionHandler,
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
