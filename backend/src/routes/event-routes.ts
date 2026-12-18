import { EventRole } from '@prisma/client';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createEventHandler,
  createJoinCodeHandler,
  joinEventHandler,
  listJoinCodesHandler,
  listMembersHandler,
  removeMemberHandler,
  revokeJoinCodeHandler,
} from '../controllers/event-controller.js';
import { authenticate, requireEventMembership, requireRole } from '../middleware/authentication.js';

const joinCodeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({
      success: false,
      error: { code: 'JOIN_RATE_LIMITED', message: 'Too many join attempts; try again later' },
    });
  },
});

export function createEventRouter(): Router {
  const router = Router();

  router.post('/', authenticate, createEventHandler);
  router.post('/join', joinCodeRateLimit, authenticate, joinEventHandler);

  router.post(
    '/:eventId/join-codes',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    createJoinCodeHandler,
  );
  router.get(
    '/:eventId/join-codes',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    listJoinCodesHandler,
  );
  router.delete(
    '/:eventId/join-codes/:codeId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    revokeJoinCodeHandler,
  );
  router.get(
    '/:eventId/members',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    listMembersHandler,
  );
  router.delete(
    '/:eventId/members/:userId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    removeMemberHandler,
  );

  return router;
}
