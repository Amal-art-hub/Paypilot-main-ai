import { Router } from 'express';
import {
  createDesignationHandler,
  deleteDesignationHandler,
  listDesignationsHandler,
  updateDesignationHandler,
} from '../controllers/designation.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requireRole('COMPANY_ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER'),
  listDesignationsHandler,
);
router.post('/', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), createDesignationHandler);
router.patch('/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), updateDesignationHandler);
router.delete('/:id', requireRole('COMPANY_ADMIN', 'HR_MANAGER'), deleteDesignationHandler);

export default router;
