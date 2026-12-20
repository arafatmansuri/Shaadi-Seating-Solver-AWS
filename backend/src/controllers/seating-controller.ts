import { EventRole, OptimizationJobType } from '@prisma/client';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError } from '../errors/api-error.js';
import {
  assignSeatManually,
  getActivePlan,
  getOptimizationJob,
  getPlanById,
  listOptimizationJobs,
  listPlans,
  lookupGuestSeatPublic,
  removeSeatAssignment,
  runAndPersistOptimization,
  swapSeatsManually,
  transitionPlanStatus,
} from '../services/seating-service.js';
import { sendSuccess } from '../utils/api-response.js';

const uuidSchema = z.string().uuid();

const optimizeSchema = z
  .object({
    jobType: z.nativeEnum(OptimizationJobType).default(OptimizationJobType.INITIAL),
    preserveExistingWhenValid: z.boolean().default(false),
  })
  .strict();

const assignSeatSchema = z
  .object({
    guestId: uuidSchema,
    tableId: uuidSchema,
    seatNumber: z.number().int().positive().max(1000).optional(),
    locked: z.boolean().optional(),
  })
  .strict();

const swapSeatsSchema = z
  .object({
    guestAId: uuidSchema,
    guestBId: uuidSchema,
  })
  .strict();

function reqEventId(request: Parameters<RequestHandler>[0]): string {
  const id = request.params['eventId'];
  if (typeof id !== 'string') throw new ApiError(400, 'INVALID_EVENT_ID', 'Event ID is required');
  return id;
}

function reqUuidParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `INVALID_${name.toUpperCase()}_ID`, `A valid ${name} ID is required`);
  }
  return value;
}

export const listPlansHandler: RequestHandler = async (req, res) => {
  sendSuccess(res, await listPlans(reqEventId(req)), 'Seating plans');
};

export const getActivePlanHandler: RequestHandler = async (req, res) => {
  const staffOnly = req.eventMembership?.role === EventRole.STAFF;
  sendSuccess(res, await getActivePlan(reqEventId(req), staffOnly), 'Active seating plan');
};

export const getPlanByIdHandler: RequestHandler = async (req, res) => {
  const planId = reqUuidParam(req.params['planId'], 'plan');
  const plan = await getPlanById(reqEventId(req), planId);
  if (req.eventMembership?.role === EventRole.STAFF && plan.status !== 'PUBLISHED') {
    throw new ApiError(403, 'INSUFFICIENT_ROLE', 'Staff can only view published seating plans');
  }
  sendSuccess(res, plan, 'Seating plan');
};

export const runOptimizationHandler: RequestHandler = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  const input = optimizeSchema.parse(req.body ?? {});
  const output = await runAndPersistOptimization(reqEventId(req), userId, input);
  sendSuccess(res, output, 'Optimization completed', 201);
};

export const listOptimizationJobsHandler: RequestHandler = async (req, res) => {
  sendSuccess(res, await listOptimizationJobs(reqEventId(req)), 'Optimization jobs');
};

export const getOptimizationJobHandler: RequestHandler = async (req, res) => {
  const jobId = reqUuidParam(req.params['jobId'], 'job');
  sendSuccess(res, await getOptimizationJob(reqEventId(req), jobId), 'Optimization job');
};

export const assignSeatHandler: RequestHandler = async (req, res) => {
  const planId = reqUuidParam(req.params['planId'], 'plan');
  const input = assignSeatSchema.parse(req.body);
  sendSuccess(res, await assignSeatManually(reqEventId(req), planId, input), 'Seat assigned');
};

export const swapSeatsHandler: RequestHandler = async (req, res) => {
  const planId = reqUuidParam(req.params['planId'], 'plan');
  const { guestAId, guestBId } = swapSeatsSchema.parse(req.body);
  sendSuccess(res, await swapSeatsManually(reqEventId(req), planId, guestAId, guestBId), 'Seats swapped');
};

export const removeAssignmentHandler: RequestHandler = async (req, res) => {
  const planId = reqUuidParam(req.params['planId'], 'plan');
  const guestId = reqUuidParam(req.params['guestId'], 'guest');
  sendSuccess(res, await removeSeatAssignment(reqEventId(req), planId, guestId), 'Assignment removed');
};

export const approvePlanHandler: RequestHandler = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  const planId = reqUuidParam(req.params['planId'], 'plan');
  sendSuccess(
    res,
    await transitionPlanStatus(reqEventId(req), planId, 'APPROVED', userId),
    'Seating plan approved',
  );
};

export const publishPlanHandler: RequestHandler = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  const planId = reqUuidParam(req.params['planId'], 'plan');
  sendSuccess(
    res,
    await transitionPlanStatus(reqEventId(req), planId, 'PUBLISHED', userId),
    'Seating plan published',
  );
};

export const archivePlanHandler: RequestHandler = async (req, res) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  const planId = reqUuidParam(req.params['planId'], 'plan');
  sendSuccess(
    res,
    await transitionPlanStatus(reqEventId(req), planId, 'ARCHIVED', userId),
    'Seating plan archived',
  );
};

export const publicLookupHandler: RequestHandler = async (req, res) => {
  const eventId = reqUuidParam(req.params['eventId'], 'event');
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : '';
  sendSuccess(res, await lookupGuestSeatPublic(eventId, code), 'Guest seating lookup');
};
