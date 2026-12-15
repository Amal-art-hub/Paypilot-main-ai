import { Router } from 'express';
import {
  loginHandler,
  registerHandler,
  resendOtpHandler,
  verifyOtpHandler,
} from '../controllers/auth.controller';

const router = Router();

router.post('/register', registerHandler);
router.post('/verify-otp', verifyOtpHandler);
router.post('/resend-otp', resendOtpHandler);
router.post('/login', loginHandler);

export default router;
