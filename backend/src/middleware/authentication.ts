import type { RequestHandler } from 'express';
import type { EventRole } from '@prisma/client';
import { prisma } from '../config/database.js';
import { ApiError } from '../errors/api-error.js';
import { verifyAccessToken } from '../auth/auth-provider.js';
import { synchronizeLocalUser } from '../services/user-service.js';

export const authenticate: RequestHandler = async (request, _response, next) => {
  const authorization = request.get('authorization');
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match?.[1]) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'A bearer access token is required');
  }

  const identity = await verifyAccessToken(match[1]);
  const user = await synchronizeLocalUser(identity);

  request.auth = identity;
  request.user = user;
  next();
};

export const requireEventMembership: RequestHandler = async (request, _response, next) => {
  if (!request.user) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }

  const eventId = singleParam(request.params['eventId']);
  if (!eventId || !isUuid(eventId)) {
    throw new ApiError(400, 'INVALID_EVENT_ID', 'A valid event ID is required');
  }

  const membership = await prisma.eventMember.findUnique({
    where: { eventId_userId: { eventId, userId: request.user.id } },
    select: { eventId: true, userId: true, role: true },
  });
  if (!membership) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'You are not a member of this event');
  }

  request.eventMembership = membership;
  next();
};

export function requireRole(...roles: EventRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.eventMembership) {
      next(new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required'));
      return;
    }
    if (!roles.includes(request.eventMembership.role)) {
      next(new ApiError(403, 'INSUFFICIENT_ROLE', 'Your event role cannot perform this action'));
      return;
    }
    next();
  };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}
