import { getTrustedProfile, type AuthenticatedIdentity } from '../auth/auth-provider.js';
import { prisma } from '../config/database.js';
import { ApiError } from '../errors/api-error.js';

export async function synchronizeProfile(
  identity: AuthenticatedIdentity,
  userId: string,
  overwrite = false,
) {
  const currentUser = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { fullName: true, email: true },
  });
  const needsProfile = overwrite || !currentUser.email || !currentUser.fullName;
  const trusted = needsProfile ? await getTrustedProfile(identity) : {};
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(trusted.email === undefined || (!overwrite && currentUser.email)
        ? {}
        : { email: trusted.email }),
      ...(trusted.fullName === undefined || (!overwrite && currentUser.fullName)
        ? {}
        : { fullName: trusted.fullName }),
    },
  });
  return getProfileWithMemberships(userId);
}

export async function updateProfile(
  identity: AuthenticatedIdentity,
  userId: string,
  fullName: string,
) {
  const currentUser = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true },
  });
  const trusted = currentUser.email ? {} : await getTrustedProfile(identity);
  await prisma.user.update({
    where: { id: userId },
    data: {
      fullName,
      ...(trusted.email === undefined ? {} : { email: trusted.email }),
    },
  });
  return getProfileWithMemberships(userId);
}

async function getProfileWithMemberships(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      eventMemberships: {
        orderBy: { joinedAt: 'asc' },
        select: {
          role: true,
          joinedAt: true,
          event: {
            select: {
              id: true,
              name: true,
              description: true,
              weddingDate: true,
              venueName: true,
              venueAddress: true,
              venueCapacity: true,
              status: true,
            },
          },
        },
      },
    },
  });
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    memberships: user.eventMemberships.map(({ event, role, joinedAt }) => ({
      event,
      role,
      joinedAt,
    })),
  };
}

export function requireAuthenticatedContext(
  identity: AuthenticatedIdentity | undefined,
  userId: string | undefined,
): { identity: AuthenticatedIdentity; userId: string } {
  if (!identity || !userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  return { identity, userId };
}
