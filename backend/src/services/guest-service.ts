import { randomInt } from 'node:crypto';
import { ConstraintType, RsvpStatus, type Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { ApiError } from '../errors/api-error.js';

export interface FamilyGroupInput {
  name: string;
  side?: string | undefined;
  prioritizeTogether?: boolean | undefined;
  allowAdjacentSplit?: boolean | undefined;
  description?: string | null | undefined;
}

export interface GuestInput {
  familyGroupId?: string | null | undefined;
  fullName: string;
  invitationCode?: string | null | undefined;
  email?: string | null | undefined;
  phone?: string | null | undefined;
  ageCategory?: string | undefined;
  category?: string | undefined;
  isElderly?: boolean | undefined;
  requiresAccessibility?: boolean | undefined;
  requiresDraughtFreeSeat?: boolean | undefined;
  isVip?: boolean | undefined;
  preferredCompanionIds?: string[] | undefined;
  rsvpStatus?: RsvpStatus | undefined;
  notes?: string | null | undefined;
}

export interface ConstraintInput {
  guestAId: string;
  guestBId: string;
  constraintType: ConstraintType;
  reason?: string | null | undefined;
}

const guestInclude = {
  familyGroup: { select: { id: true, name: true } },
} satisfies Prisma.GuestInclude;

// ---------- Families ----------

export async function listFamilies(eventId: string) {
  return prisma.familyGroup.findMany({
    where: { eventId },
    orderBy: { name: 'asc' },
  });
}

export async function createFamily(eventId: string, input: FamilyGroupInput) {
  return prisma.familyGroup.create({
    data: {
      eventId,
      name: input.name,
      side: input.side ?? 'Mutual',
      prioritizeTogether: input.prioritizeTogether ?? true,
      allowAdjacentSplit: input.allowAdjacentSplit ?? true,
      ...(input.description === undefined ? {} : { description: input.description }),
    },
  });
}

export async function updateFamily(
  eventId: string,
  familyId: string,
  input: Partial<FamilyGroupInput>,
) {
  const existing = await prisma.familyGroup.findFirst({ where: { id: familyId, eventId } });
  if (!existing) {
    throw new ApiError(404, 'FAMILY_NOT_FOUND', 'Family group not found in this event');
  }
  const data: Prisma.FamilyGroupUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.side !== undefined) data.side = input.side;
  if (input.prioritizeTogether !== undefined) data.prioritizeTogether = input.prioritizeTogether;
  if (input.allowAdjacentSplit !== undefined) data.allowAdjacentSplit = input.allowAdjacentSplit;
  if (input.description !== undefined) data.description = input.description;
  return prisma.familyGroup.update({ where: { id: familyId }, data });
}

export async function deleteFamily(eventId: string, familyId: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.familyGroup.findFirst({ where: { id: familyId, eventId } });
    if (!existing) {
      throw new ApiError(404, 'FAMILY_NOT_FOUND', 'Family group not found in this event');
    }
    await tx.guest.updateMany({
      where: { eventId, familyGroupId: familyId },
      data: { familyGroupId: null },
    });
    await tx.familyGroup.delete({ where: { id: familyId } });
    return { deleted: true };
  });
}

// ---------- Guests ----------

export interface ListGuestsQuery {
  search?: string | undefined;
  rsvpStatus?: RsvpStatus | undefined;
  familyGroupId?: string | undefined;
  category?: string | undefined;
  staffRestricted?: boolean | undefined;
}

export async function listGuests(eventId: string, query: ListGuestsQuery = {}) {
  const where: Prisma.GuestWhereInput = { eventId };
  if (query.rsvpStatus) where.rsvpStatus = query.rsvpStatus;
  if (query.familyGroupId) where.familyGroupId = query.familyGroupId;
  if (query.category) where.category = query.category;
  if (query.search?.trim()) {
    const q = query.search.trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { invitationCode: { contains: q, mode: 'insensitive' } },
      { familyGroup: { name: { contains: q, mode: 'insensitive' } } },
    ];
  }

  // Data minimization: STAFF never receives email, phone, or private guest notes.
  if (query.staffRestricted) {
    return prisma.guest.findMany({
      where,
      select: {
        id: true,
        eventId: true,
        familyGroupId: true,
        familyGroup: { select: { id: true, name: true } },
        fullName: true,
        invitationCode: true,
        ageCategory: true,
        category: true,
        isElderly: true,
        requiresAccessibility: true,
        requiresDraughtFreeSeat: true,
        isVip: true,
        preferredCompanionIds: true,
        rsvpStatus: true,
        checkedIn: true,
        checkedInAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ fullName: 'asc' }, { createdAt: 'asc' }],
    });
  }

  return prisma.guest.findMany({
    where,
    include: guestInclude,
    orderBy: [{ fullName: 'asc' }, { createdAt: 'asc' }],
  });
}

export async function getGuest(eventId: string, guestId: string) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, eventId },
    include: guestInclude,
  });
  if (!guest) {
    throw new ApiError(404, 'GUEST_NOT_FOUND', 'Guest not found in this event');
  }
  return guest;
}

export async function createGuest(eventId: string, input: GuestInput) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    if (input.familyGroupId) {
      await assertFamilyInEvent(tx, eventId, input.familyGroupId);
    }
    let created = null;
    const maxAttempts = input.invitationCode ? 1 : 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const code = input.invitationCode ?? generateInvitationCode();
      try {
        created = await tx.guest.create({
          data: {
            eventId,
            familyGroupId: input.familyGroupId ?? null,
            fullName: input.fullName,
            invitationCode: code,
            email: input.email ?? null,
            phone: input.phone ?? null,
            ageCategory: input.ageCategory ?? (input.isElderly ? 'Elderly' : 'Adult'),
            category: input.category ?? (input.isVip ? 'VIP' : 'Bride Family'),
            isElderly: input.isElderly ?? input.ageCategory === 'Elderly',
            requiresAccessibility: input.requiresAccessibility ?? false,
            requiresDraughtFreeSeat: input.requiresDraughtFreeSeat ?? false,
            isVip: input.isVip ?? false,
            preferredCompanionIds: input.preferredCompanionIds ?? [],
            rsvpStatus: input.rsvpStatus ?? RsvpStatus.PENDING,
            notes: input.notes ?? null,
          },
          include: guestInclude,
        });
        break;
      } catch (error: unknown) {
        const isUnique =
          typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
        if (!isUnique || attempt === maxAttempts - 1) {
          if (isUnique) {
            throw new ApiError(
              409,
              'DUPLICATE_INVITATION_CODE',
              'An invitation code collision occurred; please try again.',
            );
          }
          throw error;
        }
      }
    }
    if (!created) {
      throw new ApiError(500, 'GUEST_CREATE_FAILED', 'Unable to create guest');
    }
    await bumpSeatingInputVersion(tx, eventId);
    return created;
  });
}

export async function updateGuest(eventId: string, guestId: string, input: Partial<GuestInput>) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const existing = await tx.guest.findFirst({ where: { id: guestId, eventId } });
    if (!existing) {
      throw new ApiError(404, 'GUEST_NOT_FOUND', 'Guest not found in this event');
    }
    if (input.familyGroupId) {
      await assertFamilyInEvent(tx, eventId, input.familyGroupId);
    }

    const data: Prisma.GuestUpdateInput = {};
    if (input.familyGroupId !== undefined) {
      data.familyGroup =
        input.familyGroupId === null
          ? { disconnect: true }
          : { connect: { eventId_id: { eventId, id: input.familyGroupId } } };
    }
    if (input.fullName !== undefined) data.fullName = input.fullName;
    if (input.invitationCode !== undefined) data.invitationCode = input.invitationCode;
    if (input.email !== undefined) data.email = input.email;
    if (input.phone !== undefined) data.phone = input.phone;
    if (input.ageCategory !== undefined) {
      data.ageCategory = input.ageCategory;
      if (input.isElderly === undefined) {
        data.isElderly = input.ageCategory === 'Elderly';
      }
    }
    if (input.category !== undefined) data.category = input.category;
    if (input.isElderly !== undefined) data.isElderly = input.isElderly;
    if (input.requiresAccessibility !== undefined) {
      data.requiresAccessibility = input.requiresAccessibility;
    }
    if (input.requiresDraughtFreeSeat !== undefined) {
      data.requiresDraughtFreeSeat = input.requiresDraughtFreeSeat;
    }
    if (input.isVip !== undefined) data.isVip = input.isVip;
    if (input.preferredCompanionIds !== undefined) {
      data.preferredCompanionIds = input.preferredCompanionIds;
    }
    if (input.rsvpStatus !== undefined) data.rsvpStatus = input.rsvpStatus;
    if (input.notes !== undefined) data.notes = input.notes;

    const updated = await tx.guest.update({
      where: { id: guestId },
      data,
      include: guestInclude,
    });
    await bumpSeatingInputVersion(tx, eventId);
    return updated;
  });
}

export async function deleteGuest(eventId: string, guestId: string) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const existing = await tx.guest.findFirst({ where: { id: guestId, eventId } });
    if (!existing) {
      throw new ApiError(404, 'GUEST_NOT_FOUND', 'Guest not found in this event');
    }
    const publishedAssignment = await tx.seatingAssignment.findFirst({
      where: { eventId, guestId, plan: { status: 'PUBLISHED' } },
      select: { id: true },
    });
    if (publishedAssignment) {
      throw new ApiError(
        409,
        'GUEST_IN_PUBLISHED_PLAN',
        'A guest in a published seating plan cannot be deleted; decline their RSVP instead.',
      );
    }
    await tx.seatingAssignment.deleteMany({ where: { eventId, guestId } });
    await tx.guest.delete({ where: { id: guestId } });
    await bumpSeatingInputVersion(tx, eventId);
    return { deleted: true };
  });
}

export async function bulkUpdateRsvp(eventId: string, guestIds: string[], rsvpStatus: RsvpStatus) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const result = await tx.guest.updateMany({
      where: { eventId, id: { in: guestIds } },
      data: { rsvpStatus },
    });
    await bumpSeatingInputVersion(tx, eventId);
    return { updatedCount: result.count };
  });
}

export async function bulkDeleteGuests(eventId: string, guestIds: string[]) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const publishedCount = await tx.seatingAssignment.count({
      where: { eventId, guestId: { in: guestIds }, plan: { status: 'PUBLISHED' } },
    });
    if (publishedCount > 0) {
      throw new ApiError(
        409,
        'GUEST_IN_PUBLISHED_PLAN',
        'One or more selected guests belong to a published seating plan and cannot be deleted.',
      );
    }
    await tx.seatingAssignment.deleteMany({ where: { eventId, guestId: { in: guestIds } } });
    const result = await tx.guest.deleteMany({ where: { eventId, id: { in: guestIds } } });
    await bumpSeatingInputVersion(tx, eventId);
    return { deletedCount: result.count };
  });
}

export async function bulkImportGuests(
  eventId: string,
  items: Array<GuestInput & { familyName?: string | undefined }>,
) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const existingFamilies = await tx.familyGroup.findMany({ where: { eventId } });
    const familyByName = new Map(existingFamilies.map((f) => [f.name.trim().toLowerCase(), f.id]));

    const created = [];
    for (const item of items) {
      let familyGroupId = item.familyGroupId ?? null;
      if (!familyGroupId && item.familyName?.trim()) {
        const key = item.familyName.trim().toLowerCase();
        const found = familyByName.get(key);
        if (found) {
          familyGroupId = found;
        } else {
          const newFam = await tx.familyGroup.create({
            data: { eventId, name: item.familyName.trim() },
          });
          familyByName.set(key, newFam.id);
          familyGroupId = newFam.id;
        }
      }
      const guest = await tx.guest.create({
        data: {
          eventId,
          familyGroupId,
          fullName: item.fullName,
          invitationCode: item.invitationCode ?? generateInvitationCode(),
          email: item.email ?? null,
          phone: item.phone ?? null,
          ageCategory: item.ageCategory ?? (item.isElderly ? 'Elderly' : 'Adult'),
          category: item.category ?? (item.isVip ? 'VIP' : 'Bride Family'),
          isElderly: item.isElderly ?? item.ageCategory === 'Elderly',
          requiresAccessibility: item.requiresAccessibility ?? false,
          requiresDraughtFreeSeat: item.requiresDraughtFreeSeat ?? false,
          isVip: item.isVip ?? false,
          preferredCompanionIds: item.preferredCompanionIds ?? [],
          rsvpStatus: item.rsvpStatus ?? RsvpStatus.PENDING,
          notes: item.notes ?? null,
        },
        include: guestInclude,
      });
      created.push(guest);
    }

    await bumpSeatingInputVersion(tx, eventId);
    return { importedCount: created.length, guests: created };
  });
}

export async function toggleGuestCheckIn(eventId: string, guestId: string, checkedIn?: boolean) {
  const existing = await prisma.guest.findFirst({ where: { id: guestId, eventId } });
  if (!existing) {
    throw new ApiError(404, 'GUEST_NOT_FOUND', 'Guest not found in this event');
  }
  const nextCheckedIn = checkedIn ?? !existing.checkedIn;
  return prisma.guest.update({
    where: { id: guestId },
    data: {
      checkedIn: nextCheckedIn,
      checkedInAt: nextCheckedIn ? new Date() : null,
    },
    include: guestInclude,
  });
}

// ---------- Constraints ----------

export async function listConstraints(eventId: string) {
  return prisma.seatingConstraint.findMany({
    where: { eventId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createConstraint(eventId: string, input: ConstraintInput) {
  if (input.guestAId === input.guestBId) {
    throw new ApiError(400, 'INVALID_CONSTRAINT', 'A guest cannot have a constraint with themselves');
  }
  return prisma
    .$transaction(async (tx) => {
      await lockEventRow(tx, eventId);
      const count = await tx.guest.count({
        where: { eventId, id: { in: [input.guestAId, input.guestBId] } },
      });
      if (count !== 2) {
        throw new ApiError(400, 'INVALID_GUESTS', 'Both guests must belong to this event');
      }
      const created = await tx.seatingConstraint.create({
        data: {
          eventId,
          guestAId: input.guestAId,
          guestBId: input.guestBId,
          constraintType: input.constraintType,
          reason: input.reason ?? null,
        },
      });
      await bumpSeatingInputVersion(tx, eventId);
      return created;
    })
    .catch((error: unknown) => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ApiError(
          409,
          'DUPLICATE_CONSTRAINT',
          'A constraint already exists between these two guests',
        );
      }
      throw error;
    });
}

export async function deleteConstraint(eventId: string, constraintId: string) {
  return prisma.$transaction(async (tx) => {
    await lockEventRow(tx, eventId);
    const existing = await tx.seatingConstraint.findFirst({ where: { id: constraintId, eventId } });
    if (!existing) {
      throw new ApiError(404, 'CONSTRAINT_NOT_FOUND', 'Constraint not found in this event');
    }
    await tx.seatingConstraint.delete({ where: { id: constraintId } });
    await bumpSeatingInputVersion(tx, eventId);
    return { deleted: true };
  });
}

// ---------- Helpers ----------

async function lockEventRow(tx: Prisma.TransactionClient, eventId: string): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "events" WHERE "id" = ${eventId}::uuid FOR UPDATE
  `;
  if (rows.length === 0) {
    throw new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found');
  }
}

async function assertFamilyInEvent(
  tx: Prisma.TransactionClient,
  eventId: string,
  familyId: string,
): Promise<void> {
  const fam = await tx.familyGroup.findFirst({ where: { id: familyId, eventId }, select: { id: true } });
  if (!fam) {
    throw new ApiError(400, 'INVALID_FAMILY_ID', 'Family group does not belong to this event');
  }
}

async function bumpSeatingInputVersion(tx: Prisma.TransactionClient, eventId: string): Promise<void> {
  await tx.event.update({
    where: { id: eventId },
    data: { seatingInputVersion: { increment: 1 } },
  });
}

function generateInvitationCode(): string {
  const randomDigits = randomInt(100_000, 1_000_000);
  const year = new Date().getUTCFullYear();
  return `SS-${year}-${randomDigits}`;
}
