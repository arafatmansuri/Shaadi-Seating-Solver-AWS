import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError } from '../errors/api-error.js';
import {
  createEvent,
  generateEventJoinCode,
  joinEvent,
  listEventJoinCodes,
  listEventMembers,
  removeEventMember,
  revokeEventJoinCode,
} from '../services/event-service.js';
import { sendSuccess } from '../utils/api-response.js';

const createEventSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    weddingDate: z.iso.datetime({ offset: true }),
    venueName: z.string().trim().min(1).max(200),
    venueAddress: z.string().trim().max(500).optional(),
    venueCapacity: z.number().int().positive().max(100_000),
  })
  .strict();

const joinCodeSchema = z
  .object({
    code: z.string().min(16).max(64),
  })
  .strict();

const createJoinCodeSchema = z
  .object({
    role: z.enum(['HOST', 'STAFF']),
  })
  .strict();

export const createEventHandler: RequestHandler = async (request, response) => {
  const input = createEventSchema.parse(request.body);
  const userId = request.user?.id;
  if (!userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  const result = await createEvent(input, userId);
  sendSuccess(response, result, 'Event created', 201);
};

export const joinEventHandler: RequestHandler = async (request, response) => {
  const { code } = joinCodeSchema.parse(request.body);
  const userId = request.user?.id;
  if (!userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  const result = await joinEvent(code, userId);
  sendSuccess(response, result, 'Joined event', 201);
};

export const createJoinCodeHandler: RequestHandler = async (request, response) => {
  const { role } = createJoinCodeSchema.parse(request.body);
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const code = await generateEventJoinCode(eventId, role);
  sendSuccess(response, code, 'Join code generated', 201);
};

export const listJoinCodesHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const codes = await listEventJoinCodes(eventId);
  sendSuccess(response, codes, 'Event join codes');
};

export const revokeJoinCodeHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  const codeId = singleParam(request.params['codeId']);
  if (!eventId || !codeId || !isUuid(codeId)) {
    throw new ApiError(400, 'INVALID_CODE_ID', 'A valid join-code ID is required');
  }
  const result = await revokeEventJoinCode(eventId, codeId);
  sendSuccess(response, result, 'Join code revoked');
};

export const listMembersHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const members = await listEventMembers(eventId);
  sendSuccess(response, members, 'Event members');
};

export const removeMemberHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  const userId = singleParam(request.params['userId']);
  if (!eventId || !userId || !isUuid(userId)) {
    throw new ApiError(400, 'INVALID_USER_ID', 'A valid user ID is required');
  }
  const result = await removeEventMember(eventId, userId);
  sendSuccess(response, result, 'Event member removed');
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}
