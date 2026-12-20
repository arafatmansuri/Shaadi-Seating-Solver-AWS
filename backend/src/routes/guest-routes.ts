import { EventRole } from '@prisma/client';
import { Router } from 'express';
import {
  bulkDeleteGuestsHandler,
  bulkImportGuestsHandler,
  bulkUpdateRsvpHandler,
  checkInGuestHandler,
  createConstraintHandler,
  createFamilyHandler,
  createGuestHandler,
  deleteConstraintHandler,
  deleteFamilyHandler,
  deleteGuestHandler,
  getGuestHandler,
  listConstraintsHandler,
  listFamiliesHandler,
  listGuestsHandler,
  updateFamilyHandler,
  updateGuestHandler,
} from '../controllers/guest-controller.js';
import { authenticate, requireEventMembership, requireRole } from '../middleware/authentication.js';

export function createEventGuestRouter(): Router {
  const router = Router({ mergeParams: true });
  const member = [authenticate, requireEventMembership] as const;

  // Family Groups (ADMIN/HOST manage; STAFF excluded to minimize data exposure)
  router.get('/families', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), listFamiliesHandler);
  router.post('/families', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), createFamilyHandler);
  router.patch(
    '/families/:familyId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    updateFamilyHandler,
  );
  router.delete(
    '/families/:familyId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    deleteFamilyHandler,
  );

  // Guests (ADMIN/HOST full CRUD; STAFF allowed only check-in updates)
  router.get('/guests', ...member, requireRole(EventRole.ADMIN, EventRole.HOST, EventRole.STAFF), listGuestsHandler);
  router.post('/guests', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), createGuestHandler);
  router.post(
    '/guests/import',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    bulkImportGuestsHandler,
  );
  router.patch(
    '/guests/bulk-rsvp',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    bulkUpdateRsvpHandler,
  );
  router.post(
    '/guests/bulk-delete',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    bulkDeleteGuestsHandler,
  );
  router.get(
    '/guests/:guestId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    getGuestHandler,
  );
  router.patch(
    '/guests/:guestId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    updateGuestHandler,
  );
  router.delete(
    '/guests/:guestId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    deleteGuestHandler,
  );
  router.patch(
    '/guests/:guestId/check-in',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST, EventRole.STAFF),
    checkInGuestHandler,
  );

  // Seating Constraints (strictly hidden from STAFF)
  router.get('/constraints', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), listConstraintsHandler);
  router.post('/constraints', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), createConstraintHandler);
  router.delete(
    '/constraints/:constraintId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    deleteConstraintHandler,
  );

  return router;
}
