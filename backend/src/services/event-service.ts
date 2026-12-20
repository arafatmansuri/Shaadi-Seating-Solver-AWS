import { randomInt } from 'node:crypto';
import { EventRole, EventStatus, TableZone, type Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { ApiError } from '../errors/api-error.js';
import { generateJoinCode, hashJoinCode, isJoinCodeFormatValid } from '../utils/join-code.js';

export interface CreateEventInput {
  name: string;
  coupleTitle?: string | undefined;
  eventType?: string | undefined;
  startTime?: string | undefined;
  description?: string | undefined;
  weddingDate: string;
  venueName: string;
  venueAddress?: string | undefined;
  venueCapacity: number;
  weights?: Record<string, number> | undefined;
  status?: EventStatus | undefined;
}

export interface UpdateEventInput {
  name?: string | undefined;
  coupleTitle?: string | null | undefined;
  eventType?: string | null | undefined;
  startTime?: string | null | undefined;
  description?: string | null | undefined;
  weddingDate?: string | undefined;
  venueName?: string | undefined;
  venueAddress?: string | null | undefined;
  venueCapacity?: number | undefined;
  weights?: Record<string, number> | undefined;
  venueFeatures?: Array<Record<string, unknown>> | undefined;
  status?: EventStatus | undefined;
}

export interface VenueTableInput {
  name?: string | undefined;
  tableNumber: number;
  capacity: number;
  zone: TableZone;
  isAccessible: boolean;
  accessibleSeatCapacity: number;
  nearDraught: boolean;
  isVipPreferred?: boolean | undefined;
  locked?: boolean | undefined;
  positionX?: number | undefined;
  positionY?: number | undefined;
}

export interface VenueTableUpdateInput {
  name?: string | null | undefined;
  tableNumber?: number | undefined;
  capacity?: number | undefined;
  zone?: TableZone | undefined;
  isAccessible?: boolean | undefined;
  accessibleSeatCapacity?: number | undefined;
  nearDraught?: boolean | undefined;
  isVipPreferred?: boolean | undefined;
  locked?: boolean | undefined;
  positionX?: number | null | undefined;
  positionY?: number | null | undefined;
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
        ...(input.coupleTitle === undefined ? {} : { coupleTitle: input.coupleTitle }),
        ...(input.eventType === undefined ? {} : { eventType: input.eventType }),
        ...(input.startTime === undefined ? {} : { startTime: input.startTime }),
        ...(input.description === undefined ? {} : { description: input.description }),
        weddingDate: new Date(input.weddingDate),
        venueName: input.venueName,
        ...(input.venueAddress === undefined ? {} : { venueAddress: input.venueAddress }),
        venueCapacity: input.venueCapacity,
        ...(input.weights === undefined ? {} : { weights: input.weights as Prisma.InputJsonValue }),
        ...(input.status === undefined ? {} : { status: input.status }),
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

export async function listEventsForUser(userId: string) {
  return prisma.event.findMany({
    where: { members: { some: { userId } } },
    orderBy: [{ weddingDate: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function getEvent(eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw eventNotFound();
  return event;
}

export async function updateEvent(eventId: string, input: UpdateEventInput) {
  return prisma.$transaction(async (transaction) => {
    const current = await lockEvent(transaction, eventId);
    if (
      input.venueCapacity !== undefined &&
      input.venueCapacity !== current.venueCapacity &&
      (await transaction.seatingPlan.count({ where: { eventId, status: 'PUBLISHED' } })) > 0
    ) {
      throw new ApiError(
        409,
        'PUBLISHED_SEATING_PROTECTED',
        'Venue capacity cannot change while a published seating plan exists',
      );
    }
    if (input.venueCapacity !== undefined && input.venueCapacity !== current.venueCapacity) {
      const configured = await transaction.venueTable.aggregate({
        where: { eventId },
        _sum: { capacity: true },
      });
      if ((configured._sum.capacity ?? 0) > input.venueCapacity) throw venueCapacityExceeded();
    }
    const data: Prisma.EventUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.coupleTitle !== undefined) data.coupleTitle = input.coupleTitle;
    if (input.eventType !== undefined) data.eventType = input.eventType;
    if (input.startTime !== undefined) data.startTime = input.startTime;
    if (input.description !== undefined) data.description = input.description;
    if (input.weddingDate !== undefined) data.weddingDate = new Date(input.weddingDate);
    if (input.venueName !== undefined) data.venueName = input.venueName;
    if (input.venueAddress !== undefined) data.venueAddress = input.venueAddress;
    if (input.venueCapacity !== undefined) data.venueCapacity = input.venueCapacity;
    if (input.weights !== undefined) data.weights = input.weights as Prisma.InputJsonValue;
    if (input.venueFeatures !== undefined) {
      data.venueFeatures = input.venueFeatures as Prisma.InputJsonValue;
    }
    if (input.status !== undefined) data.status = input.status;
    if (input.venueCapacity !== undefined && input.venueCapacity !== current.venueCapacity) {
      data.seatingInputVersion = { increment: 1 };
    }
    return transaction.event.update({
      where: { id: eventId },
      data,
    });
  });
}

export async function duplicateEvent(eventId: string, creatorId: string) {
  const codes = (['HOST', 'STAFF'] as const).map((role) => ({
    role,
    code: generateJoinCode(),
  }));
  const expiresAt = createCodeExpiration();

  return prisma.$transaction(async (tx) => {
    const source = await tx.event.findUnique({
      where: { id: eventId },
      include: {
        familyGroups: true,
        guests: true,
        tables: true,
        constraints: true,
      },
    });
    if (!source) throw eventNotFound();

    const createdEvent = await tx.event.create({
      data: {
        name: `${source.name} (Copy)`,
        coupleTitle: source.coupleTitle,
        eventType: source.eventType,
        startTime: source.startTime,
        description: source.description,
        weddingDate: source.weddingDate,
        venueName: source.venueName,
        venueAddress: source.venueAddress,
        venueCapacity: source.venueCapacity,
        ...(source.weights === null ? {} : { weights: source.weights as Prisma.InputJsonValue }),
        ...(source.venueFeatures === null
          ? {}
          : { venueFeatures: source.venueFeatures as Prisma.InputJsonValue }),
        status: EventStatus.DRAFT,
        createdBy: creatorId,
      },
    });

    await tx.eventMember.create({
      data: { eventId: createdEvent.id, userId: creatorId, role: EventRole.ADMIN },
    });
    await tx.joinCode.createMany({
      data: codes.map(({ role, code }) => ({
        eventId: createdEvent.id,
        codeHash: hashJoinCode(code),
        role,
        expiresAt,
      })),
    });

    const familyIdMap = new Map<string, string>();
    for (const fam of source.familyGroups) {
      const createdFam = await tx.familyGroup.create({
        data: {
          eventId: createdEvent.id,
          name: fam.name,
          side: fam.side,
          prioritizeTogether: fam.prioritizeTogether,
          allowAdjacentSplit: fam.allowAdjacentSplit,
          description: fam.description,
        },
      });
      familyIdMap.set(fam.id, createdFam.id);
    }

    if (source.tables.length > 0) {
      await tx.venueTable.createMany({
        data: source.tables.map((t) => ({
          eventId: createdEvent.id,
          name: t.name,
          tableNumber: t.tableNumber,
          capacity: t.capacity,
          zone: t.zone,
          isAccessible: t.isAccessible,
          accessibleSeatCapacity: t.accessibleSeatCapacity,
          nearDraught: t.nearDraught,
          isVipPreferred: t.isVipPreferred,
          locked: t.locked,
          positionX: t.positionX,
          positionY: t.positionY,
        })),
      });
    }

    const guestIdMap = new Map<string, string>();
    const year = new Date().getUTCFullYear();
    for (const g of source.guests) {
      const createdGuest = await tx.guest.create({
        data: {
          eventId: createdEvent.id,
          familyGroupId: g.familyGroupId ? (familyIdMap.get(g.familyGroupId) ?? null) : null,
          fullName: g.fullName,
          invitationCode: `SS-${year}-${randomInt(100_000, 1_000_000)}`,
          email: g.email,
          phone: g.phone,
          ageCategory: g.ageCategory,
          category: g.category,
          isElderly: g.isElderly,
          requiresAccessibility: g.requiresAccessibility,
          requiresDraughtFreeSeat: g.requiresDraughtFreeSeat,
          isVip: g.isVip,
          rsvpStatus: g.rsvpStatus,
          notes: g.notes,
        },
      });
      guestIdMap.set(g.id, createdGuest.id);
    }

    for (const c of source.constraints) {
      const guestAId = guestIdMap.get(c.guestAId);
      const guestBId = guestIdMap.get(c.guestBId);
      if (!guestAId || !guestBId) continue;
      await tx.seatingConstraint.create({
        data: {
          eventId: createdEvent.id,
          guestAId,
          guestBId,
          constraintType: c.constraintType,
          reason: c.reason,
        },
      });
    }

    return {
      event: createdEvent,
      role: EventRole.ADMIN,
      joinCodes: codes.map(({ role, code }) => ({ role, code, expiresAt })),
    };
  });
}

export async function deleteEvent(eventId: string) {
  return prisma.$transaction(async (transaction) => {
    const event = await lockEvent(transaction, eventId);
    const [guestCount, planCount, jobCount] = await Promise.all([
      transaction.guest.count({ where: { eventId } }),
      transaction.seatingPlan.count({ where: { eventId } }),
      transaction.optimizationJob.count({ where: { eventId } }),
    ]);
    if (guestCount + planCount + jobCount > 0) {
      await transaction.joinCode.updateMany({
        where: { eventId, isActive: true },
        data: { isActive: false },
      });
      const archived = await transaction.event.update({
        where: { id: event.id },
        data: { status: EventStatus.ARCHIVED },
      });
      return { deleted: false, archived: true, event: archived };
    }
    await transaction.event.delete({ where: { id: event.id } });
    return { deleted: true, archived: false };
  });
}

export async function listVenueTables(eventId: string) {
  await getEvent(eventId);
  return prisma.venueTable.findMany({ where: { eventId }, orderBy: { tableNumber: 'asc' } });
}

export async function getVenueTable(eventId: string, tableId: string) {
  const table = await prisma.venueTable.findFirst({ where: { id: tableId, eventId } });
  if (!table) throw tableNotFound();
  return table;
}

export async function createVenueTable(eventId: string, input: VenueTableInput) {
  validateTableAccessibility(input);
  return prisma
    .$transaction(async (transaction) => {
      const event = await lockEvent(transaction, eventId);
      const configured = await transaction.venueTable.aggregate({
        where: { eventId },
        _sum: { capacity: true },
      });
      if ((configured._sum.capacity ?? 0) + input.capacity > event.venueCapacity) {
        throw venueCapacityExceeded();
      }
      const table = await transaction.venueTable.create({
        data: {
          eventId,
          ...(input.name === undefined ? {} : { name: input.name }),
          tableNumber: input.tableNumber,
          capacity: input.capacity,
          zone: input.zone,
          isAccessible: input.isAccessible,
          accessibleSeatCapacity: input.accessibleSeatCapacity,
          nearDraught: input.nearDraught,
          isVipPreferred: input.isVipPreferred ?? false,
          locked: input.locked ?? false,
          ...(input.positionX === undefined ? {} : { positionX: input.positionX }),
          ...(input.positionY === undefined ? {} : { positionY: input.positionY }),
        },
      });
      await incrementSeatingInputVersion(transaction, eventId);
      return table;
    })
    .catch(mapTableConflict);
}

export async function bulkCreateVenueTables(
  eventId: string,
  input: Omit<VenueTableInput, 'tableNumber' | 'positionX' | 'positionY'> & {
    startingTableNumber: number;
    numberOfTables: number;
  },
) {
  validateTableAccessibility(input);
  return prisma
    .$transaction(async (transaction) => {
      const event = await lockEvent(transaction, eventId);
      const configured = await transaction.venueTable.aggregate({
        where: { eventId },
        _sum: { capacity: true },
      });
      if (
        (configured._sum.capacity ?? 0) + input.numberOfTables * input.capacity >
        event.venueCapacity
      ) {
        throw venueCapacityExceeded();
      }
      const tables = Array.from({ length: input.numberOfTables }, (_, index) => ({
        eventId,
        tableNumber: input.startingTableNumber + index,
        capacity: input.capacity,
        zone: input.zone,
        isAccessible: input.isAccessible,
        accessibleSeatCapacity: input.accessibleSeatCapacity,
        nearDraught: input.nearDraught,
      }));
      await transaction.venueTable.createMany({ data: tables });
      await incrementSeatingInputVersion(transaction, eventId);
      return transaction.venueTable.findMany({
        where: {
          eventId,
          tableNumber: {
            gte: input.startingTableNumber,
            lt: input.startingTableNumber + input.numberOfTables,
          },
        },
        orderBy: { tableNumber: 'asc' },
      });
    })
    .catch(mapTableConflict);
}

export async function updateVenueTable(
  eventId: string,
  tableId: string,
  input: VenueTableUpdateInput,
) {
  return prisma
    .$transaction(async (transaction) => {
      await lockEvent(transaction, eventId);
      const current = await transaction.venueTable.findFirst({ where: { id: tableId, eventId } });
      if (!current) throw tableNotFound();
      validateTableAccessibility({
        capacity: input.capacity ?? current.capacity,
        isAccessible: input.isAccessible ?? current.isAccessible,
        accessibleSeatCapacity: input.accessibleSeatCapacity ?? current.accessibleSeatCapacity,
      });
      const solverRelevant =
        (input.tableNumber !== undefined && input.tableNumber !== current.tableNumber) ||
        (input.capacity !== undefined && input.capacity !== current.capacity) ||
        (input.zone !== undefined && input.zone !== current.zone) ||
        (input.isAccessible !== undefined && input.isAccessible !== current.isAccessible) ||
        (input.accessibleSeatCapacity !== undefined &&
          input.accessibleSeatCapacity !== current.accessibleSeatCapacity) ||
        (input.nearDraught !== undefined && input.nearDraught !== current.nearDraught);
      if (solverRelevant) {
        const publishedUse = await transaction.seatingAssignment.findFirst({
          where: { eventId, tableId, plan: { status: 'PUBLISHED' } },
          select: { id: true },
        });
        if (publishedUse) {
          throw new ApiError(
            409,
            'PUBLISHED_SEATING_PROTECTED',
            'Table configuration cannot change while a published seating plan uses it',
          );
        }
      }
      if (input.capacity !== undefined && input.capacity !== current.capacity) {
        const otherCapacity = await transaction.venueTable.aggregate({
          where: { eventId, id: { not: tableId } },
          _sum: { capacity: true },
        });
        const event = await transaction.event.findUnique({ where: { id: eventId } });
        if (!event || (otherCapacity._sum.capacity ?? 0) + input.capacity > event.venueCapacity) {
          throw venueCapacityExceeded();
        }
      }
      const data: Prisma.VenueTableUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.tableNumber !== undefined) data.tableNumber = input.tableNumber;
      if (input.capacity !== undefined) data.capacity = input.capacity;
      if (input.zone !== undefined) data.zone = input.zone;
      if (input.isAccessible !== undefined) data.isAccessible = input.isAccessible;
      if (input.accessibleSeatCapacity !== undefined) {
        data.accessibleSeatCapacity = input.accessibleSeatCapacity;
      }
      if (input.nearDraught !== undefined) data.nearDraught = input.nearDraught;
      if (input.isVipPreferred !== undefined) data.isVipPreferred = input.isVipPreferred;
      if (input.locked !== undefined) data.locked = input.locked;
      if (input.positionX !== undefined) data.positionX = input.positionX;
      if (input.positionY !== undefined) data.positionY = input.positionY;
      const table = await transaction.venueTable.update({ where: { id: tableId }, data });
      if (solverRelevant) await incrementSeatingInputVersion(transaction, eventId);
      return table;
    })
    .catch(mapTableConflict);
}

export async function deleteVenueTable(eventId: string, tableId: string) {
  return prisma.$transaction(async (transaction) => {
    await lockEvent(transaction, eventId);
    const table = await transaction.venueTable.findFirst({ where: { id: tableId, eventId } });
    if (!table) throw tableNotFound();
    const assignment = await transaction.seatingAssignment.findFirst({
      where: { eventId, tableId },
      select: { id: true },
    });
    if (assignment) {
      throw new ApiError(
        409,
        'TABLE_IN_USE',
        'A table with seating assignments cannot be deleted without a revision workflow',
      );
    }
    await transaction.venueTable.delete({ where: { id: tableId } });
    await incrementSeatingInputVersion(transaction, eventId);
    return { deleted: true };
  });
}

export async function getVenueLayout(eventId: string) {
  const [event, tables] = await Promise.all([
    getEvent(eventId),
    prisma.venueTable.findMany({
      where: { eventId },
      orderBy: { tableNumber: 'asc' },
      select: { id: true, tableNumber: true, positionX: true, positionY: true },
    }),
  ]);
  return {
    eventId: event.id,
    tables,
    features: Array.isArray(event.venueFeatures) ? event.venueFeatures : [],
  };
}

export async function updateVenueLayout(
  eventId: string,
  positions: Array<{ tableId: string; positionX: number; positionY: number }>,
) {
  return prisma.$transaction(async (transaction) => {
    await lockEvent(transaction, eventId);
    const ids = positions.map(({ tableId }) => tableId);
    const tables = await transaction.venueTable.findMany({
      where: { eventId, id: { in: ids } },
      select: { id: true },
    });
    if (tables.length !== ids.length) {
      throw new ApiError(400, 'INVALID_TABLES', 'Every table must belong to this event');
    }
    await Promise.all(
      positions.map(({ tableId, positionX, positionY }) =>
        transaction.venueTable.update({
          where: { id: tableId },
          data: { positionX, positionY },
        }),
      ),
    );
    return transaction.venueTable.findMany({
      where: { eventId },
      orderBy: { tableNumber: 'asc' },
      select: { id: true, tableNumber: true, positionX: true, positionY: true },
    });
  });
}

export async function getVenueSummary(eventId: string) {
  const event = await getEvent(eventId);
  const [tables, confirmedGuests] = await Promise.all([
    prisma.venueTable.findMany({ where: { eventId } }),
    prisma.guest.count({ where: { eventId, rsvpStatus: 'CONFIRMED' } }),
  ]);
  const zones = {
    WARM: { tables: 0, capacity: 0 },
    NEUTRAL: { tables: 0, capacity: 0 },
    COLD: { tables: 0, capacity: 0 },
  };
  for (const table of tables) {
    zones[table.zone].tables += 1;
    zones[table.zone].capacity += table.capacity;
  }
  const configuredSeats = tables.reduce((total, table) => total + table.capacity, 0);
  return {
    venueCapacity: event.venueCapacity,
    totalTables: tables.length,
    configuredSeats,
    confirmedGuests,
    remainingSeats: event.venueCapacity - configuredSeats,
    accessibleSeats: tables.reduce((total, table) => total + table.accessibleSeatCapacity, 0),
    zones,
  };
}

export async function getEventDashboard(eventId: string) {
  const event = await getEvent(eventId);
  const [guests, tables, latestJob] = await Promise.all([
    prisma.guest.groupBy({ by: ['rsvpStatus'], where: { eventId }, _count: { _all: true } }),
    prisma.venueTable.findMany({
      where: { eventId },
      select: { capacity: true, accessibleSeatCapacity: true },
    }),
    prisma.optimizationJob.findFirst({
      where: { eventId },
      orderBy: { createdAt: 'desc' },
      select: { status: true },
    }),
  ]);
  const guestCounts = { CONFIRMED: 0, PENDING: 0, DECLINED: 0 };
  for (const group of guests) guestCounts[group.rsvpStatus] = group._count._all;
  return {
    event,
    totalGuests: Object.values(guestCounts).reduce((total, count) => total + count, 0),
    confirmedGuests: guestCounts.CONFIRMED,
    pendingGuests: guestCounts.PENDING,
    declinedGuests: guestCounts.DECLINED,
    totalTables: tables.length,
    totalConfiguredCapacity: tables.reduce((total, table) => total + table.capacity, 0),
    accessibleSeatCount: tables.reduce((total, table) => total + table.accessibleSeatCapacity, 0),
    seatingGenerationStatus: latestJob?.status ?? 'NOT_STARTED',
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
  if (joinCode.event.status === EventStatus.ARCHIVED) {
    throw new ApiError(410, 'EVENT_ARCHIVED', 'Archived events cannot accept new members');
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

async function lockEvent(transaction: Prisma.TransactionClient, eventId: string) {
  const rows = await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "events" WHERE "id" = ${eventId}::uuid FOR UPDATE
  `;
  if (rows.length === 0) throw eventNotFound();
  const event = await transaction.event.findUnique({ where: { id: eventId } });
  if (!event) throw eventNotFound();
  return event;
}

async function incrementSeatingInputVersion(
  transaction: Prisma.TransactionClient,
  eventId: string,
): Promise<void> {
  await transaction.event.update({
    where: { id: eventId },
    data: { seatingInputVersion: { increment: 1 } },
  });
}

function validateTableAccessibility(input: {
  capacity: number;
  isAccessible: boolean;
  accessibleSeatCapacity: number;
}): void {
  if (input.accessibleSeatCapacity > input.capacity) {
    throw new ApiError(
      400,
      'INVALID_ACCESSIBLE_CAPACITY',
      'Accessible seats cannot exceed table capacity',
    );
  }
  if (!input.isAccessible && input.accessibleSeatCapacity !== 0) {
    throw new ApiError(
      400,
      'INVALID_ACCESSIBLE_CAPACITY',
      'Non-accessible tables cannot have accessible seats',
    );
  }
}

function eventNotFound(): ApiError {
  return new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found');
}

function tableNotFound(): ApiError {
  return new ApiError(404, 'TABLE_NOT_FOUND', 'The table was not found in this event');
}

function venueCapacityExceeded(): ApiError {
  return new ApiError(
    409,
    'VENUE_CAPACITY_EXCEEDED',
    'Configured table capacity exceeds venue capacity',
  );
}

function mapTableConflict(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new ApiError(
      409,
      'DUPLICATE_TABLE_NUMBER',
      'A table with this number already exists in the event',
    );
  }
  throw error;
}

function createCodeExpiration(): Date {
  return new Date(Date.now() + env.JOIN_CODE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}
