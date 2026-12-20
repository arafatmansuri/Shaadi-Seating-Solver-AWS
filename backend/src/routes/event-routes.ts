import { EventRole } from '@prisma/client';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  bulkCreateVenueTablesHandler,
  createEventHandler,
  createJoinCodeHandler,
  createVenueTableHandler,
  deleteEventHandler,
  deleteVenueTableHandler,
  duplicateEventHandler,
  getEventDashboardHandler,
  getEventHandler,
  getVenueLayoutHandler,
  getVenueSummaryHandler,
  getVenueTableHandler,
  joinEventHandler,
  listEventsHandler,
  listJoinCodesHandler,
  listMembersHandler,
  listVenueTablesHandler,
  removeMemberHandler,
  revokeJoinCodeHandler,
  updateEventHandler,
  updateVenueLayoutHandler,
  updateVenueTableHandler,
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
  router.get('/', authenticate, listEventsHandler);
  router.post('/join', joinCodeRateLimit, authenticate, joinEventHandler);

  router.get('/:eventId', authenticate, requireEventMembership, getEventHandler);
  router.patch(
    '/:eventId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    updateEventHandler,
  );
  router.post(
    '/:eventId/duplicate',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    duplicateEventHandler,
  );
  router.delete(
    '/:eventId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    deleteEventHandler,
  );
  router.get('/:eventId/tables', authenticate, requireEventMembership, listVenueTablesHandler);
  router.post(
    '/:eventId/tables/bulk',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    bulkCreateVenueTablesHandler,
  );
  router.post(
    '/:eventId/tables',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    createVenueTableHandler,
  );
  router.get(
    '/:eventId/tables/:tableId',
    authenticate,
    requireEventMembership,
    getVenueTableHandler,
  );
  router.patch(
    '/:eventId/tables/:tableId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    updateVenueTableHandler,
  );
  router.delete(
    '/:eventId/tables/:tableId',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    deleteVenueTableHandler,
  );
  router.get('/:eventId/venue-layout', authenticate, requireEventMembership, getVenueLayoutHandler);
  router.patch(
    '/:eventId/venue-layout',
    authenticate,
    requireEventMembership,
    requireRole(EventRole.ADMIN),
    updateVenueLayoutHandler,
  );
  router.get(
    '/:eventId/venue-summary',
    authenticate,
    requireEventMembership,
    getVenueSummaryHandler,
  );
  router.get('/:eventId/dashboard', authenticate, requireEventMembership, getEventDashboardHandler);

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
