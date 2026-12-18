import { EventRole } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/database.js';
import { ApiError } from '../errors/api-error.js';
import { generateJoinCode, hashJoinCode, isJoinCodeFormatValid } from '../utils/join-code.js';

export interface CreateEventInput {
  name: string;
  description?: string | undefined;
  weddingDate: string;
  venueName: string;
  venueAddress?: string | undefined;
  venueCapacity: number;
}

export async function createEvent(input: CreateEventInput, creatorId: string) {
  const codes = (['HOST', 'STAFF'] as const).map((role) => ({
    role,
    code: generateJoinCode(),
  }));
  const expiresAt = createCodeExpiration();

  const event = await prisma.$transaction(async (transaction) => {
    const createdEvent = await transaction.event.create({
      data: {
        name: input.name,
        ...(input.description === undefined ? {} : { description: input.description }),
        weddingDate: new Date(input.weddingDate),
        venueName: input.venueName,
        ...(input.venueAddress === undefined ? {} : { venueAddress: input.venueAddress }),
        venueCapacity: input.venueCapacity,
        createdBy: creatorId,
      },
    });
    await transaction.eventMember.create({
      data: { eventId: createdEvent.id, userId: creatorId, role: EventRole.ADMIN },
    });
    await transaction.joinCode.createMany({
      data: codes.map(({ role, code }) => ({
        eventId: createdEvent.id,
        codeHash: hashJoinCode(code),
        role,
        expiresAt,
      })),
    });
    return createdEvent;
  });

  return {
    event,
    role: EventRole.ADMIN,
    joinCodes: codes.map(({ role, code }) => ({ role, code, expiresAt })),
  };
}

export async function joinEvent(code: string, userId: string) {
  if (!isJoinCodeFormatValid(code)) {
    throw new ApiError(400, 'INVALID_JOIN_CODE', 'The join code format is invalid');
  }
  const joinCode = await prisma.joinCode.findUnique({
    where: { codeHash: hashJoinCode(code) },
    include: {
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
  });
  if (!joinCode) {
    throw new ApiError(404, 'INVALID_JOIN_CODE', 'The join code is invalid');
  }
  if (!joinCode.isActive) {
    throw new ApiError(410, 'JOIN_CODE_REVOKED', 'The join code has been revoked');
  }
  if (joinCode.expiresAt <= new Date()) {
    throw new ApiError(410, 'JOIN_CODE_EXPIRED', 'The join code has expired');
  }

  const existing = await prisma.eventMember.findUnique({
    where: { eventId_userId: { eventId: joinCode.eventId, userId } },
    select: { role: true },
  });
  if (existing) {
    throw new ApiError(
      409,
      'ALREADY_EVENT_MEMBER',
      `You already belong to this event as ${existing.role}; the existing role was not changed`,
    );
  }

  try {
    await prisma.eventMember.create({
      data: { eventId: joinCode.eventId, userId, role: joinCode.role },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'ALREADY_EVENT_MEMBER', 'You already belong to this event');
    }
    throw error;
  }
  return { event: joinCode.event, role: joinCode.role };
}

export async function generateEventJoinCode(eventId: string, role: 'HOST' | 'STAFF') {
  const code = generateJoinCode();
  const created = await prisma.joinCode.create({
    data: { eventId, codeHash: hashJoinCode(code), role, expiresAt: createCodeExpiration() },
    select: { id: true, role: true, expiresAt: true, createdAt: true },
  });
  return { ...created, code };
}

export async function listEventJoinCodes(eventId: string) {
  const codes = await prisma.joinCode.findMany({
    where: { eventId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, role: true, expiresAt: true, isActive: true, createdAt: true },
  });
  return codes.map((joinCode) => ({
    ...joinCode,
    maskedIdentifier: `****-${joinCode.id.slice(-4)}`,
  }));
}

export async function revokeEventJoinCode(eventId: string, codeId: string) {
  const result = await prisma.joinCode.updateMany({
    where: { id: codeId, eventId },
    data: { isActive: false },
  });
  if (result.count === 0) {
    throw new ApiError(404, 'JOIN_CODE_NOT_FOUND', 'The join code was not found');
  }
  return { revoked: true };
}

export async function listEventMembers(eventId: string) {
  const members = await prisma.eventMember.findMany({
    where: { eventId },
    orderBy: { joinedAt: 'asc' },
    select: {
      role: true,
      joinedAt: true,
      user: { select: { id: true, fullName: true, email: true } },
    },
  });
  return members.map(({ user, role, joinedAt }) => ({ user, role, joinedAt }));
}

export async function removeEventMember(eventId: string, targetUserId: string) {
  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${eventId}::uuid FOR UPDATE
    `;
    const membership = await transaction.eventMember.findUnique({
      where: { eventId_userId: { eventId, userId: targetUserId } },
      select: { id: true, role: true },
    });
    if (!membership) {
      throw new ApiError(404, 'MEMBER_NOT_FOUND', 'The event member was not found');
    }
    if (membership.role === EventRole.ADMIN) {
      const adminCount = await transaction.eventMember.count({
        where: { eventId, role: EventRole.ADMIN },
      });
      if (adminCount <= 1) {
        throw new ApiError(
          409,
          'LAST_EVENT_ADMIN',
          'The last event administrator cannot be removed',
        );
      }
    }
    await transaction.eventMember.delete({ where: { id: membership.id } });
  });
  return { removed: true };
}

function createCodeExpiration(): Date {
  return new Date(Date.now() + env.JOIN_CODE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}
