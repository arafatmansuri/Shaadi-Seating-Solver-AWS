import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api-error.js';
import { getUserEvents } from '../services/user-service.js';
import { sendSuccess } from '../utils/api-response.js';

export const getMyEvents: RequestHandler = async (request, response) => {
  const userId = request.user?.id;
  if (!userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  const events = await getUserEvents(userId);
  sendSuccess(response, events, 'User events');
};
