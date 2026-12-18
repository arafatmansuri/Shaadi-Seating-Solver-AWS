import type { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import type { AuthenticatedIdentity } from '../auth/auth-provider.js';

const eventSummarySelect = {
  id: true,
  name: true,
  description: true,
  weddingDate: true,
  venueName: true,
  venueAddress: true,
  venueCapacity: true,
  status: true,
} satisfies Prisma.EventSelect;

export async function synchronizeLocalUser(identity: AuthenticatedIdentity) {
  return prisma.user.upsert({
    where: { cognitoSub: identity.subject },
    update: {},
    create: {
      cognitoSub: identity.subject,
      email: identity.email ?? null,
      fullName: identity.fullName ?? null,
    },
    select: { id: true, cognitoSub: true, fullName: true, email: true },
  });
}

export async function getUserEvents(userId: string) {
  const memberships = await prisma.eventMember.findMany({
    where: { userId },
    orderBy: { joinedAt: 'asc' },
    select: {
      role: true,
      joinedAt: true,
      event: { select: eventSummarySelect },
    },
  });
  return memberships.map(({ event, role, joinedAt }) => ({ event, role, joinedAt }));
}
