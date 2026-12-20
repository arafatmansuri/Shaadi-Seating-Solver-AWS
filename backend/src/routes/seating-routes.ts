import { EventRole } from '@prisma/client';
import { Router } from 'express';
import {
  approvePlanHandler,
  archivePlanHandler,
  assignSeatHandler,
  getActivePlanHandler,
  getOptimizationJobHandler,
  getPlanByIdHandler,
  listOptimizationJobsHandler,
  listPlansHandler,
  publishPlanHandler,
  removeAssignmentHandler,
  runOptimizationHandler,
  swapSeatsHandler,
} from '../controllers/seating-controller.js';
import { authenticate, requireEventMembership, requireRole } from '../middleware/authentication.js';

export function createEventSeatingRouter(): Router {
  const router = Router({ mergeParams: true });
  const member = [authenticate, requireEventMembership] as const;

  // Seating Plans
  router.get('/plans', ...member, requireRole(EventRole.ADMIN, EventRole.HOST), listPlansHandler);
  router.get(
    '/plans/active',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST, EventRole.STAFF),
    getActivePlanHandler,
  );
  router.get(
    '/plans/:planId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST, EventRole.STAFF),
    getPlanByIdHandler,
  );
  router.post(
    '/plans/:planId/assignments',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    assignSeatHandler,
  );
  router.post(
    '/plans/:planId/swap',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    swapSeatsHandler,
  );
  router.delete(
    '/plans/:planId/assignments/:guestId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    removeAssignmentHandler,
  );
  router.post(
    '/plans/:planId/approve',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    approvePlanHandler,
  );
  router.post(
    '/plans/:planId/publish',
    ...member,
    requireRole(EventRole.ADMIN),
    publishPlanHandler,
  );
  router.post(
    '/plans/:planId/archive',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    archivePlanHandler,
  );

  // Optimization Jobs
  router.post(
    '/optimize',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    runOptimizationHandler,
  );
  router.get(
    '/optimization-jobs',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    listOptimizationJobsHandler,
  );
  router.get(
    '/optimization-jobs/:jobId',
    ...member,
    requireRole(EventRole.ADMIN, EventRole.HOST),
    getOptimizationJobHandler,
  );

  return router;
}
