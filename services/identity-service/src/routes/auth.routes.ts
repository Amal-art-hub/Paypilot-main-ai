import { Router } from 'express';
import {
  acceptInviteHandler,
  createCompanyUserHandler,
  forgotPasswordHandler,
  listCompanyUsersHandler,
  loginHandler,
  logoutHandler,
  refreshTokenHandler,
  registerHandler,
  resendOtpHandler,
  resetPasswordHandler,
  verifyOtpHandler,
} from '../controllers/auth.controller';
import { requireAuth, requireRole } from '../middlewares/rbac.middleware';

const router = Router();

router.post('/register', registerHandler);
router.post('/verify-otp', verifyOtpHandler);
router.post('/resend-otp', resendOtpHandler);
router.post('/login', loginHandler);
router.post('/refresh', refreshTokenHandler);
router.post('/logout', requireAuth, logoutHandler);
router.post('/forgot-password', forgotPasswordHandler);
router.post('/reset-password', resetPasswordHandler);
router.post('/accept-invite', acceptInviteHandler);

router.get('/users', requireAuth, requireRole('COMPANY_ADMIN'), listCompanyUsersHandler);
router.post(
  '/users',
  requireAuth,
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  createCompanyUserHandler,
);

export default router;
