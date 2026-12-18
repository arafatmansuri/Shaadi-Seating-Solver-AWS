import { Router } from 'express';
import { authenticate } from '../middleware/authentication.js';
import { getMyProfile, patchMyProfile, syncProfile } from '../controllers/auth-controller.js';

export function createAuthRouter(): Router {
  const router = Router();

  router.use(authenticate);
  router.post('/sync', syncProfile);
  router.get('/me', getMyProfile);
  router.patch('/me', patchMyProfile);

  return router;
}
