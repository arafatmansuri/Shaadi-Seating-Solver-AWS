import { Router } from 'express';
import { getMyEvents } from '../controllers/user-controller.js';
import { authenticate } from '../middleware/authentication.js';

export function createUserRouter(): Router {
  const router = Router();

  router.get('/me/events', authenticate, getMyEvents);

  return router;
}
