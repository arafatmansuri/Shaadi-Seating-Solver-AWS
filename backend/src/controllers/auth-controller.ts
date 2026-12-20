import type { RequestHandler } from 'express';
import { z } from 'zod';
import { createLocalTestToken } from '../auth/auth-provider.js';
import { env } from '../config/env.js';
import { ApiError } from '../errors/api-error.js';
import {
  requireAuthenticatedContext,
  synchronizeProfile,
  updateProfile,
} from '../services/auth-service.js';
import { sendSuccess } from '../utils/api-response.js';

const localTokenSchema = z
  .object({
    email: z.string().trim().email().max(160),
    fullName: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const issueLocalDevToken: RequestHandler = async (request, response) => {
  if (env.NODE_ENV !== 'development' || !env.ENABLE_LOCAL_TEST_AUTH) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  const { email, fullName } = localTokenSchema.parse(request.body);
  const normalizedEmail = email.toLowerCase();
  const subject = `local-dev:${normalizedEmail}`;
  const derivedName =
    fullName ??
    normalizedEmail
      .split('@')[0]
      ?.replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase()) ??
    'Local Planner';
  const accessToken = createLocalTestToken(subject, {
    email: normalizedEmail,
    fullName: derivedName,
  });
  sendSuccess(
    response,
    { accessToken, expiresInSeconds: 900, email: normalizedEmail, fullName: derivedName },
    'Local development access token issued',
  );
};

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
