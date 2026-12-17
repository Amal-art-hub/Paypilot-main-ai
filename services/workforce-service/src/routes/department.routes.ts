import { Router } from 'express';
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  listDepartmentsHandler,
  updateDepartmentHandler,
} from '../controllers/department.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listDepartmentsHandler,
);
router.post('/', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), createDepartmentHandler);
router.patch('/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), updateDepartmentHandler);
router.delete('/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), deleteDepartmentHandler);

export default router;
