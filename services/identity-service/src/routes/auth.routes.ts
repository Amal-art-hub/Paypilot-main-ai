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
  resendUserInviteHandler,
  resetPasswordHandler,
  verifyOtpHandler,
} from '../controllers/auth.controller';
import { requireAuth, requireRole } from '../middlewares/rbac.middleware';
import { submitOnboardingRequestHandler } from '../controllers/onboarding.controller';
import {
  getPlatformStatsHandler,
  listOnboardingRequestsHandler,
  listPlatformCompaniesHandler,
  onboardCompanyHandler,
  reviewOnboardingRequestHandler,
  updateCompanyPlanHandler,
  updateCompanyStatusHandler,
} from '../controllers/platform.controller';

const router = Router();

router.post('/onboarding-requests', submitOnboardingRequestHandler);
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
router.post(
  '/users/:id/resend-invite',
  requireAuth,
  requireRole('COMPANY_ADMIN', 'HR_MANAGER'),
  resendUserInviteHandler,
);

router.get('/platform/stats', requireAuth, requireRole('SUPER_ADMIN'), getPlatformStatsHandler);
router.get(
  '/platform/companies',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  listPlatformCompaniesHandler,
);
router.post('/platform/companies', requireAuth, requireRole('SUPER_ADMIN'), onboardCompanyHandler);
router.patch(
  '/platform/companies/:id/status',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  updateCompanyStatusHandler,
);
router.patch(
  '/platform/companies/:id/plan',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  updateCompanyPlanHandler,
);
router.get(
  '/platform/onboarding-requests',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  listOnboardingRequestsHandler,
);
router.patch(
  '/platform/onboarding-requests/:id',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  reviewOnboardingRequestHandler,
);

export default router;
