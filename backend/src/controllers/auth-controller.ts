import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  requireAuthenticatedContext,
  synchronizeProfile,
  updateProfile,
} from '../services/auth-service.js';
import { sendSuccess } from '../utils/api-response.js';

const patchProfileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120),
  })
  .strict();

export const syncProfile: RequestHandler = async (request, response) => {
  const { identity, userId } = requireAuthenticatedContext(request.auth, request.user?.id);
  const profile = await synchronizeProfile(identity, userId, true);
  sendSuccess(response, profile, 'User profile synchronized');
};

export const getMyProfile: RequestHandler = async (request, response) => {
  const { identity, userId } = requireAuthenticatedContext(request.auth, request.user?.id);
  const profile = await synchronizeProfile(identity, userId);
  sendSuccess(response, profile, 'Authenticated user profile');
};

export const patchMyProfile: RequestHandler = async (request, response) => {
  const parsed = patchProfileSchema.parse(request.body);
  const { identity, userId } = requireAuthenticatedContext(request.auth, request.user?.id);
  const profile = await updateProfile(identity, userId, parsed.fullName);
  sendSuccess(response, profile, 'User profile updated');
};
