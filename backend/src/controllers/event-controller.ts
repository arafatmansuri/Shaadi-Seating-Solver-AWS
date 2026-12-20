import { EventStatus, TableZone } from '@prisma/client';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ApiError } from '../errors/api-error.js';
import {
  bulkCreateVenueTables,
  createEvent,
  createVenueTable,
  deleteEvent,
  deleteVenueTable,
  duplicateEvent,
  generateEventJoinCode,
  getEvent,
  getEventDashboard,
  getVenueLayout,
  getVenueSummary,
  getVenueTable,
  joinEvent,
  listEventJoinCodes,
  listEventMembers,
  listEventsForUser,
  listVenueTables,
  removeEventMember,
  revokeEventJoinCode,
  updateEvent,
  updateVenueLayout,
  updateVenueTable,
} from '../services/event-service.js';
import { sendSuccess } from '../utils/api-response.js';

const coordinateSchema = z.number().finite().min(0).max(10_000);
const tableNumberSchema = z.number().int().positive().max(2_147_483_647);
const tableCapacitySchema = z.number().int().positive().max(100_000);

const weightsSchema = z
  .object({
    familyCohesion: z.number().min(0).max(100),
    warmSeating: z.number().min(0).max(100),
    preferredCompanions: z.number().min(0).max(100),
    vipPreferences: z.number().min(0).max(100),
    seatingStability: z.number().min(0).max(100),
  })
  .strict();

const createEventSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    coupleTitle: z.string().trim().max(200).optional(),
    eventType: z.string().trim().max(100).optional(),
    startTime: z.string().trim().max(20).optional(),
    description: z.string().trim().max(2000).optional(),
    weddingDate: z.iso.datetime({ offset: true }),
    venueName: z.string().trim().min(1).max(200),
    venueAddress: z.string().trim().max(500).optional(),
    venueCapacity: z.number().int().positive().max(100_000),
    weights: weightsSchema.optional(),
    status: z.nativeEnum(EventStatus).optional(),
  })
  .strict();

const updateEventSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    coupleTitle: z.string().trim().max(200).nullable(),
    eventType: z.string().trim().max(100).nullable(),
    startTime: z.string().trim().max(20).nullable(),
    description: z.string().trim().max(2000).nullable(),
    weddingDate: z.iso.datetime({ offset: true }),
    venueName: z.string().trim().min(1).max(200),
    venueAddress: z.string().trim().max(500).nullable(),
    venueCapacity: z.number().int().positive().max(100_000),
    weights: weightsSchema,
    venueFeatures: z.array(z.record(z.string(), z.unknown())).max(200),
    status: z.nativeEnum(EventStatus),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0);

const createVenueTableSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    tableNumber: tableNumberSchema,
    capacity: tableCapacitySchema,
    zone: z.nativeEnum(TableZone),
    isAccessible: z.boolean().default(false),
    accessibleSeatCapacity: z.number().int().nonnegative().default(0),
    nearDraught: z.boolean().default(false),
    isVipPreferred: z.boolean().default(false),
    locked: z.boolean().default(false),
    positionX: coordinateSchema.optional(),
    positionY: coordinateSchema.optional(),
  })
  .strict()
  .superRefine(validateAccessibleSeats);

const updateVenueTableSchema = z
  .object({
    name: z.string().trim().max(120).nullable(),
    tableNumber: tableNumberSchema,
    capacity: tableCapacitySchema,
    zone: z.nativeEnum(TableZone),
    isAccessible: z.boolean(),
    accessibleSeatCapacity: z.number().int().nonnegative(),
    nearDraught: z.boolean(),
    isVipPreferred: z.boolean(),
    locked: z.boolean(),
    positionX: coordinateSchema.nullable(),
    positionY: coordinateSchema.nullable(),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0);

const bulkCreateTablesSchema = z
  .object({
    startingTableNumber: tableNumberSchema,
    numberOfTables: z.number().int().positive().max(1000),
    capacityPerTable: tableCapacitySchema,
    zone: z.nativeEnum(TableZone),
    isAccessible: z.boolean().default(false),
    accessibleSeatCapacity: z.number().int().nonnegative().default(0),
    nearDraught: z.boolean().default(false),
  })
  .strict()
  .superRefine(validateAccessibleSeats)
  .superRefine(({ startingTableNumber, numberOfTables }, context) => {
    if (startingTableNumber + numberOfTables - 1 > 2_147_483_647) {
      context.addIssue({
        code: 'custom',
        message: 'Generated table numbers exceed the supported range',
        path: ['numberOfTables'],
      });
    }
  });

const venueLayoutSchema = z
  .object({
    tables: z
      .array(
        z
          .object({
            tableId: z.string().uuid(),
            positionX: coordinateSchema,
            positionY: coordinateSchema,
          })
          .strict(),
      )
      .max(1000),
  })
  .strict()
  .superRefine(({ tables }, context) => {
    const tableIds = tables.map(({ tableId }) => tableId);
    if (new Set(tableIds).size !== tableIds.length) {
      context.addIssue({ code: 'custom', message: 'Table IDs must be unique', path: ['tables'] });
    }
  });

const joinCodeSchema = z
  .object({
    code: z.string().min(16).max(64),
  })
  .strict();

const createJoinCodeSchema = z
  .object({
    role: z.enum(['HOST', 'STAFF']),
  })
  .strict();

export const createEventHandler: RequestHandler = async (request, response) => {
  const input = createEventSchema.parse(request.body);
  const userId = request.user?.id;
  if (!userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  const result = await createEvent(input, userId);
  sendSuccess(response, result, 'Event created', 201);
};

export const listEventsHandler: RequestHandler = async (request, response) => {
  const userId = request.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  sendSuccess(response, await listEventsForUser(userId), 'Events');
};

export const getEventHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await getEvent(requiredEventId(request)), 'Event');
};

export const updateEventHandler: RequestHandler = async (request, response) => {
  sendSuccess(
    response,
    await updateEvent(requiredEventId(request), updateEventSchema.parse(request.body)),
    'Event updated',
  );
};

export const duplicateEventHandler: RequestHandler = async (request, response) => {
  const userId = request.user?.id;
  if (!userId) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  sendSuccess(
    response,
    await duplicateEvent(requiredEventId(request), userId),
    'Event duplicated',
    201,
  );
};

export const deleteEventHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await deleteEvent(requiredEventId(request)), 'Event deleted');
};

export const listVenueTablesHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await listVenueTables(requiredEventId(request)), 'Venue tables');
};

export const getVenueTableHandler: RequestHandler = async (request, response) => {
  const tableId = requiredUuidParam(request.params['tableId'], 'table');
  sendSuccess(response, await getVenueTable(requiredEventId(request), tableId), 'Venue table');
};

export const createVenueTableHandler: RequestHandler = async (request, response) => {
  const input = createVenueTableSchema.parse(request.body);
  sendSuccess(
    response,
    await createVenueTable(requiredEventId(request), input),
    'Venue table created',
    201,
  );
};

export const bulkCreateVenueTablesHandler: RequestHandler = async (request, response) => {
  const { startingTableNumber, numberOfTables, capacityPerTable, ...tableFields } =
    bulkCreateTablesSchema.parse(request.body);
  const tables = await bulkCreateVenueTables(requiredEventId(request), {
    ...tableFields,
    startingTableNumber,
    numberOfTables,
    capacity: capacityPerTable,
  });
  sendSuccess(response, tables, 'Venue tables created', 201);
};

export const updateVenueTableHandler: RequestHandler = async (request, response) => {
  const tableId = requiredUuidParam(request.params['tableId'], 'table');
  sendSuccess(
    response,
    await updateVenueTable(
      requiredEventId(request),
      tableId,
      updateVenueTableSchema.parse(request.body),
    ),
    'Venue table updated',
  );
};

export const deleteVenueTableHandler: RequestHandler = async (request, response) => {
  const tableId = requiredUuidParam(request.params['tableId'], 'table');
  sendSuccess(
    response,
    await deleteVenueTable(requiredEventId(request), tableId),
    'Venue table deleted',
  );
};

export const getVenueLayoutHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await getVenueLayout(requiredEventId(request)), 'Venue layout');
};

export const updateVenueLayoutHandler: RequestHandler = async (request, response) => {
  const { tables } = venueLayoutSchema.parse(request.body);
  sendSuccess(
    response,
    await updateVenueLayout(requiredEventId(request), tables),
    'Venue layout updated',
  );
};

export const getVenueSummaryHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await getVenueSummary(requiredEventId(request)), 'Venue summary');
};

export const getEventDashboardHandler: RequestHandler = async (request, response) => {
  sendSuccess(response, await getEventDashboard(requiredEventId(request)), 'Event dashboard');
};

export const joinEventHandler: RequestHandler = async (request, response) => {
  const { code } = joinCodeSchema.parse(request.body);
  const userId = request.user?.id;
  if (!userId) {
    throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
  }
  const result = await joinEvent(code, userId);
  sendSuccess(response, result, 'Joined event', 201);
};

export const createJoinCodeHandler: RequestHandler = async (request, response) => {
  const { role } = createJoinCodeSchema.parse(request.body);
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const code = await generateEventJoinCode(eventId, role);
  sendSuccess(response, code, 'Join code generated', 201);
};

export const listJoinCodesHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const codes = await listEventJoinCodes(eventId);
  sendSuccess(response, codes, 'Event join codes');
};

export const revokeJoinCodeHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  const codeId = singleParam(request.params['codeId']);
  if (!eventId || !codeId || !isUuid(codeId)) {
    throw new ApiError(400, 'INVALID_CODE_ID', 'A valid join-code ID is required');
  }
  const result = await revokeEventJoinCode(eventId, codeId);
  sendSuccess(response, result, 'Join code revoked');
};

export const listMembersHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  if (!eventId) {
    throw new ApiError(403, 'EVENT_MEMBERSHIP_REQUIRED', 'Event membership is required');
  }
  const members = await listEventMembers(eventId);
  sendSuccess(response, members, 'Event members');
};

export const removeMemberHandler: RequestHandler = async (request, response) => {
  const eventId = request.eventMembership?.eventId;
  const userId = singleParam(request.params['userId']);
  if (!eventId || !userId || !isUuid(userId)) {
    throw new ApiError(400, 'INVALID_USER_ID', 'A valid user ID is required');
  }
  const result = await removeEventMember(eventId, userId);
  sendSuccess(response, result, 'Event member removed');
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function validateAccessibleSeats(
  value: {
    capacity?: number;
    capacityPerTable?: number;
    isAccessible: boolean;
    accessibleSeatCapacity: number;
  },
  context: z.RefinementCtx,
): void {
  const capacity = value.capacity ?? value.capacityPerTable;
  if (capacity !== undefined && value.accessibleSeatCapacity > capacity) {
    context.addIssue({
      code: 'custom',
      message: 'Accessible seats cannot exceed table capacity',
      path: ['accessibleSeatCapacity'],
    });
  }
  if (!value.isAccessible && value.accessibleSeatCapacity !== 0) {
    context.addIssue({
      code: 'custom',
      message: 'Non-accessible tables cannot have accessible seats',
      path: ['accessibleSeatCapacity'],
    });
  }
}

function requiredEventId(request: Parameters<RequestHandler>[0]): string {
  const eventId = singleParam(request.params['eventId']);
  if (!eventId || !isUuid(eventId)) {
    throw new ApiError(400, 'INVALID_EVENT_ID', 'A valid event ID is required');
  }
  return eventId;
}

function requiredUuidParam(value: string | string[] | undefined, resource: string): string {
  const id = singleParam(value);
  if (!id || !isUuid(id)) {
    throw new ApiError(
      400,
      `INVALID_${resource.toUpperCase()}_ID`,
      `A valid ${resource} ID is required`,
    );
  }
  return id;
}
