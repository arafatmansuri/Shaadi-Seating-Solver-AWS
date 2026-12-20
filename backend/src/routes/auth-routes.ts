import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/authentication.js';
import {
  getMyProfile,
  issueLocalDevToken,
  patchMyProfile,
  syncProfile,
} from '../controllers/auth-controller.js';

const localTokenRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'AUTH_RATE_LIMITED',
        message: 'Too many local token requests; please wait and try again.',
      },
    });
  },
});

export function createAuthRouter(): Router {
  const router = Router();

  // Strictly development-only token issuer; never registered in test or production.
  if (env.NODE_ENV === 'development' && env.ENABLE_LOCAL_TEST_AUTH) {
    router.post('/local-token', localTokenRateLimit, issueLocalDevToken);
  }

  router.use(authenticate);
  router.post('/sync', syncProfile);
  router.get('/me', getMyProfile);
  router.patch('/me', patchMyProfile);

  return router;
}
