import { ConstraintType, EventRole, RsvpStatus } from '@prisma/client';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError } from '../errors/api-error.js';
import {
  bulkDeleteGuests,
  bulkImportGuests,
  bulkUpdateRsvp,
  createConstraint,
  createFamily,
  createGuest,
  deleteConstraint,
  deleteFamily,
  deleteGuest,
  getGuest,
  listConstraints,
  listFamilies,
  listGuests,
  toggleGuestCheckIn,
  updateFamily,
  updateGuest,
} from '../services/guest-service.js';
import { sendSuccess } from '../utils/api-response.js';

const uuidSchema = z.string().uuid();

const familyCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    side: z.enum(['Bride', 'Groom', 'Mutual']).optional(),
    prioritizeTogether: z.boolean().optional(),
    allowAdjacentSplit: z.boolean().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

const familyUpdateSchema = familyCreateSchema.partial().refine((v) => Object.keys(v).length > 0);

const guestCreateSchema = z
  .object({
    familyGroupId: uuidSchema.nullable().optional(),
    fullName: z.string().trim().min(1).max(160),
    invitationCode: z.string().trim().min(4).max(64).nullable().optional(),
    email: z.string().trim().email().nullable().or(z.literal('')).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    ageCategory: z.enum(['Child', 'Adult', 'Elderly']).optional(),
    category: z
      .enum([
        'Bride Family',
        'Groom Family',
        'VIP',
        'Close Friends',
        'Colleagues',
        'Vendors & Dignitaries',
      ])
      .optional(),
    isElderly: z.boolean().optional(),
    requiresAccessibility: z.boolean().optional(),
    requiresDraughtFreeSeat: z.boolean().optional(),
    isVip: z.boolean().optional(),
    preferredCompanionIds: z.array(uuidSchema).max(50).optional(),
    rsvpStatus: z.nativeEnum(RsvpStatus).optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

const guestUpdateSchema = guestCreateSchema.partial().refine((v) => Object.keys(v).length > 0);

const bulkRsvpSchema = z
  .object({
    guestIds: z.array(uuidSchema).min(1).max(1000),
    rsvpStatus: z.nativeEnum(RsvpStatus),
  })
  .strict();

const bulkDeleteSchema = z
  .object({
    guestIds: z.array(uuidSchema).min(1).max(1000),
  })
  .strict();

const bulkImportSchema = z
  .object({
    guests: z
      .array(
        guestCreateSchema.extend({
          familyName: z.string().trim().max(160).optional(),
        }),
      )
      .min(1)
      .max(1000),
  })
  .strict();

const checkInSchema = z
  .object({
    checkedIn: z.boolean().optional(),
  })
  .strict();

const constraintCreateSchema = z
  .object({
    guestAId: uuidSchema,
    guestBId: uuidSchema,
    constraintType: z.nativeEnum(ConstraintType),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

function reqEventId(request: Parameters<RequestHandler>[0]): string {
  const id = request.params['eventId'];
  if (typeof id !== 'string') throw new ApiError(400, 'INVALID_EVENT_ID', 'Event ID is required');
  return id;
}

function reqUuidParam(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `INVALID_${name.toUpperCase()}_ID`, `A valid ${name} ID is required`);
  }
  return value;
}

// Families
export const listFamiliesHandler: RequestHandler = async (req, res) => {
  sendSuccess(res, await listFamilies(reqEventId(req)), 'Family groups');
};

export const createFamilyHandler: RequestHandler = async (req, res) => {
  const input = familyCreateSchema.parse(req.body);
  sendSuccess(res, await createFamily(reqEventId(req), input), 'Family group created', 201);
};

export const updateFamilyHandler: RequestHandler = async (req, res) => {
  const familyId = reqUuidParam(req.params['familyId'], 'family');
  const input = familyUpdateSchema.parse(req.body);
  sendSuccess(res, await updateFamily(reqEventId(req), familyId, input), 'Family group updated');
};

export const deleteFamilyHandler: RequestHandler = async (req, res) => {
  const familyId = reqUuidParam(req.params['familyId'], 'family');
  sendSuccess(res, await deleteFamily(reqEventId(req), familyId), 'Family group deleted');
};

// Guests
export const listGuestsHandler: RequestHandler = async (req, res) => {
  const staffRestricted = req.eventMembership?.role === EventRole.STAFF;
  const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
  const rsvpRaw = typeof req.query['rsvpStatus'] === 'string' ? req.query['rsvpStatus'] : undefined;
  const rsvpStatus =
    rsvpRaw === 'CONFIRMED' || rsvpRaw === 'PENDING' || rsvpRaw === 'DECLINED'
      ? (rsvpRaw as RsvpStatus)
      : undefined;
  const familyGroupId =
    typeof req.query['familyGroupId'] === 'string' && uuidSchema.safeParse(req.query['familyGroupId']).success
      ? req.query['familyGroupId']
      : undefined;
  const category = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;

  sendSuccess(
    res,
    await listGuests(reqEventId(req), {
      staffRestricted,
      search,
      rsvpStatus,
      familyGroupId,
      category,
    }),
    'Guests',
  );
};

export const getGuestHandler: RequestHandler = async (req, res) => {
  const guestId = reqUuidParam(req.params['guestId'], 'guest');
  sendSuccess(res, await getGuest(reqEventId(req), guestId), 'Guest');
};

export const createGuestHandler: RequestHandler = async (req, res) => {
  const input = guestCreateSchema.parse(req.body);
  sendSuccess(
    res,
    await createGuest(reqEventId(req), { ...input, email: input.email || null }),
    'Guest created',
    201,
  );
};

export const updateGuestHandler: RequestHandler = async (req, res) => {
  const guestId = reqUuidParam(req.params['guestId'], 'guest');
  const input = guestUpdateSchema.parse(req.body);
  sendSuccess(
    res,
    await updateGuest(reqEventId(req), guestId, {
      ...input,
      ...(input.email === undefined ? {} : { email: input.email || null }),
    }),
    'Guest updated',
  );
};

export const deleteGuestHandler: RequestHandler = async (req, res) => {
  const guestId = reqUuidParam(req.params['guestId'], 'guest');
  sendSuccess(res, await deleteGuest(reqEventId(req), guestId), 'Guest deleted');
};

export const bulkUpdateRsvpHandler: RequestHandler = async (req, res) => {
  const { guestIds, rsvpStatus } = bulkRsvpSchema.parse(req.body);
  sendSuccess(res, await bulkUpdateRsvp(reqEventId(req), guestIds, rsvpStatus), 'RSVPs updated');
};

export const bulkDeleteGuestsHandler: RequestHandler = async (req, res) => {
  const { guestIds } = bulkDeleteSchema.parse(req.body);
  sendSuccess(res, await bulkDeleteGuests(reqEventId(req), guestIds), 'Guests deleted');
};

export const bulkImportGuestsHandler: RequestHandler = async (req, res) => {
  const { guests } = bulkImportSchema.parse(req.body);
  sendSuccess(
    res,
    await bulkImportGuests(
      reqEventId(req),
      guests.map((g) => ({ ...g, email: g.email || null })),
    ),
    'Guests imported',
    201,
  );
};

export const checkInGuestHandler: RequestHandler = async (req, res) => {
  const guestId = reqUuidParam(req.params['guestId'], 'guest');
  const { checkedIn } = checkInSchema.parse(req.body ?? {});
  sendSuccess(
    res,
    await toggleGuestCheckIn(reqEventId(req), guestId, checkedIn),
    'Guest check-in updated',
  );
};

// Constraints
export const listConstraintsHandler: RequestHandler = async (req, res) => {
  sendSuccess(res, await listConstraints(reqEventId(req)), 'Seating constraints');
};

export const createConstraintHandler: RequestHandler = async (req, res) => {
  const input = constraintCreateSchema.parse(req.body);
  sendSuccess(res, await createConstraint(reqEventId(req), input), 'Seating constraint created', 201);
};

export const deleteConstraintHandler: RequestHandler = async (req, res) => {
  const constraintId = reqUuidParam(req.params['constraintId'], 'constraint');
  sendSuccess(res, await deleteConstraint(reqEventId(req), constraintId), 'Seating constraint deleted');
};
