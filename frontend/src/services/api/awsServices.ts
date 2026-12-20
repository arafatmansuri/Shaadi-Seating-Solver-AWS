import { apiRequest } from '@/services/api/apiClient';
import {
  mapBackendAssignments,
  mapBackendConstraintToConflict,
  mapBackendEvent,
  mapBackendFamily,
  mapBackendGuest,
  mapBackendTable,
  mapEventToBackendCreate,
  mapTablesToVenueLayout,
  toBeEventStatus,
  toBeRsvpStatus,
  toBeTableZone,
  type BackendConstraintDto,
  type BackendEventDto,
  type BackendFamilyGroupDto,
  type BackendGuestDto,
  type BackendJoinCodeIssuedDto,
  type BackendOptimizationJobDto,
  type BackendSeatingAssignmentDto,
  type BackendSeatingPlanDto,
  type BackendUserProfileDto,
  type BackendVenueTableDto,
} from '@/services/api/mappers';
import type {
  EventService,
  GuestService,
  OptimizationJobStatus,
  OptimizationService,
  VenueService,
} from '@/services/contracts';
import type {
  ConflictPair,
  ConstraintWeights,
  FamilyGroup,
  Guest,
  RsvpStatus,
  SeatingAssignment,
  VenueLayout,
  VenueTable,
  WeddingEvent,
} from '@/types';

// ---------- Auth ----------

export interface LocalTokenResponse {
  accessToken: string;
  expiresInSeconds: number;
  email: string;
  fullName: string;
}

export const authApi = {
  requestLocalDevToken: (payload: { email: string; fullName?: string }) =>
    apiRequest<LocalTokenResponse>('/auth/local-token', {
      method: 'POST',
      body: payload,
      requiresAuth: false,
    }),
  syncProfile: () =>
    apiRequest<BackendUserProfileDto>('/auth/sync', {
      method: 'POST',
    }),
  getMe: () => apiRequest<BackendUserProfileDto>('/auth/me'),
  updateMe: (fullName: string) =>
    apiRequest<BackendUserProfileDto>('/auth/me', {
      method: 'PATCH',
      body: { fullName },
    }),
};

// ---------- Events & Team ----------

export const eventsApi = {
  list: async (signal?: AbortSignal): Promise<WeddingEvent[]> => {
    const dtos = await apiRequest<BackendEventDto[]>('/events', { signal });
    return dtos.map(mapBackendEvent);
  },
  create: async (event: Omit<WeddingEvent, 'id' | 'createdAt'>) => {
    const res = await apiRequest<{
      event: BackendEventDto;
      role: 'ADMIN';
      joinCodes: BackendJoinCodeIssuedDto[];
    }>('/events', {
      method: 'POST',
      body: {
        ...mapEventToBackendCreate(event),
        coupleTitle: event.coupleTitle,
        eventType: event.eventType,
        startTime: event.startTime,
      },
    });
    return {
      event: mapBackendEvent(res.event),
      role: res.role,
      joinCodes: res.joinCodes,
    };
  },
  update: async (eventId: string, updates: Partial<WeddingEvent>): Promise<WeddingEvent> => {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload['name'] = updates.name;
    if (updates.coupleTitle !== undefined) payload['coupleTitle'] = updates.coupleTitle;
    if (updates.eventType !== undefined) payload['eventType'] = updates.eventType;
    if (updates.startTime !== undefined) payload['startTime'] = updates.startTime;
    if (updates.venueName !== undefined) payload['venueName'] = updates.venueName;
    if (updates.venueAddress !== undefined) payload['venueAddress'] = updates.venueAddress;
    if (updates.expectedGuestCount !== undefined) {
      payload['venueCapacity'] = Math.max(1, Math.round(updates.expectedGuestCount));
    }
    if (updates.notes !== undefined) payload['description'] = updates.notes;
    if (updates.status !== undefined) payload['status'] = toBeEventStatus(updates.status);
    if (updates.date !== undefined) {
      payload['weddingDate'] = updates.date.includes('T')
        ? updates.date
        : `${updates.date}T18:00:00.000Z`;
    }
    const dto = await apiRequest<BackendEventDto>(`/events/${eventId}`, {
      method: 'PATCH',
      body: payload,
    });
    return mapBackendEvent(dto);
  },
  remove: (eventId: string) =>
    apiRequest<{ deleted: boolean; archived: boolean }>(`/events/${eventId}`, {
      method: 'DELETE',
    }),
  duplicate: async (eventId: string) => {
    const res = await apiRequest<{
      event: BackendEventDto;
      role: 'ADMIN';
      joinCodes: BackendJoinCodeIssuedDto[];
    }>(`/events/${eventId}/duplicate`, {
      method: 'POST',
    });
    return {
      event: mapBackendEvent(res.event),
      role: res.role,
      joinCodes: res.joinCodes,
    };
  },
  updateWeights: (eventId: string, weights: ConstraintWeights) =>
    apiRequest<BackendEventDto>(`/events/${eventId}`, {
      method: 'PATCH',
      body: { weights },
    }),
  joinByCode: (code: string) =>
    apiRequest<{ event: BackendEventDto; role: 'HOST' | 'STAFF' }>('/events/join', {
      method: 'POST',
      body: { code },
    }),
  getDashboard: (eventId: string, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>(`/events/${eventId}/dashboard`, { signal }),
  getVenueSummary: (eventId: string, signal?: AbortSignal) =>
    apiRequest<Record<string, unknown>>(`/events/${eventId}/venue-summary`, { signal }),
  listJoinCodes: (eventId: string) =>
    apiRequest<
      Array<{
        id: string;
        role: 'HOST' | 'STAFF';
        expiresAt: string;
        isActive: boolean;
        createdAt: string;
        maskedIdentifier: string;
      }>
    >(`/events/${eventId}/join-codes`),
  createJoinCode: (eventId: string, role: 'HOST' | 'STAFF') =>
    apiRequest<{
      id: string;
      role: 'HOST' | 'STAFF';
      code: string;
      expiresAt: string;
      createdAt: string;
    }>(`/events/${eventId}/join-codes`, {
      method: 'POST',
      body: { role },
    }),
  revokeJoinCode: (eventId: string, codeId: string) =>
    apiRequest<{ revoked: boolean }>(`/events/${eventId}/join-codes/${codeId}`, {
      method: 'DELETE',
    }),
  listMembers: (eventId: string) =>
    apiRequest<
      Array<{
        user: { id: string; fullName: string | null; email: string | null };
        role: 'ADMIN' | 'HOST' | 'STAFF';
        joinedAt: string;
      }>
    >(`/events/${eventId}/members`),
  removeMember: (eventId: string, userId: string) =>
    apiRequest<{ removed: boolean }>(`/events/${eventId}/members/${userId}`, {
      method: 'DELETE',
    }),
};

// ---------- Venue & Tables ----------

export const venueApi = {
  listTables: async (eventId: string, signal?: AbortSignal): Promise<VenueLayout> => {
    const [dtos, layout] = await Promise.all([
      apiRequest<BackendVenueTableDto[]>(`/events/${eventId}/tables`, { signal }),
      apiRequest<{ eventId: string; features?: VenueLayout['features'] }>(
        `/events/${eventId}/venue-layout`,
        { signal },
      ),
    ]);
    return mapTablesToVenueLayout(eventId, dtos, layout.features ?? []);
  },
  bulkCreateTables: async (
    eventId: string,
    payload: {
      startingTableNumber: number;
      numberOfTables: number;
      capacityPerTable: number;
      zone: 'WARM' | 'NEUTRAL' | 'COLD';
      isAccessible: boolean;
      accessibleSeatCapacity: number;
      nearDraught: boolean;
    },
  ) => {
    const dtos = await apiRequest<BackendVenueTableDto[]>(`/events/${eventId}/tables/bulk`, {
      method: 'POST',
      body: payload,
    });
    return dtos.map((d, i) => mapBackendTable(d, i));
  },
  saveFeatures: (eventId: string, features: VenueLayout['features']) =>
    apiRequest<BackendEventDto>(`/events/${eventId}`, {
      method: 'PATCH',
      body: { venueFeatures: features },
    }),
  createTable: async (
    eventId: string,
    table: Omit<VenueTable, 'id' | 'eventId'>,
  ): Promise<VenueTable> => {
    const dto = await apiRequest<BackendVenueTableDto>(`/events/${eventId}/tables`, {
      method: 'POST',
      body: {
        name: table.name,
        tableNumber: table.tableNumber,
        capacity: table.capacity,
        zone: toBeTableZone(table.zone),
        isAccessible: table.isAccessible,
        accessibleSeatCapacity: table.isAccessible ? Math.min(2, table.capacity) : 0,
        nearDraught: table.isColdDraught,
        isVipPreferred: table.isVipPreferred,
        locked: table.locked,
        positionX: Math.max(0, Math.min(10000, table.x)),
        positionY: Math.max(0, Math.min(10000, table.y)),
      },
    });
    return mapBackendTable(dto, table.tableNumber - 1);
  },
  updateTable: async (eventId: string, tableId: string, updates: Partial<VenueTable>) => {
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload['name'] = updates.name;
    if (updates.tableNumber !== undefined) payload['tableNumber'] = updates.tableNumber;
    if (updates.capacity !== undefined) payload['capacity'] = updates.capacity;
    if (updates.zone !== undefined) payload['zone'] = toBeTableZone(updates.zone);
    if (updates.isAccessible !== undefined) {
      payload['isAccessible'] = updates.isAccessible;
      if (!updates.isAccessible) payload['accessibleSeatCapacity'] = 0;
    }
    if (updates.isColdDraught !== undefined) payload['nearDraught'] = updates.isColdDraught;
    if (updates.isVipPreferred !== undefined) payload['isVipPreferred'] = updates.isVipPreferred;
    if (updates.locked !== undefined) payload['locked'] = updates.locked;
    if (updates.x !== undefined) payload['positionX'] = Math.max(0, Math.min(10000, updates.x));
    if (updates.y !== undefined) payload['positionY'] = Math.max(0, Math.min(10000, updates.y));
    const dto = await apiRequest<BackendVenueTableDto>(`/events/${eventId}/tables/${tableId}`, {
      method: 'PATCH',
      body: payload,
    });
    return mapBackendTable(dto, dto.tableNumber - 1);
  },
  saveLayout: (eventId: string, tables: Array<{ tableId: string; positionX: number; positionY: number }>) =>
    apiRequest<BackendVenueTableDto[]>(`/events/${eventId}/venue-layout`, {
      method: 'PATCH',
      body: { tables },
    }),
  deleteTable: (eventId: string, tableId: string) =>
    apiRequest<{ deleted: boolean }>(`/events/${eventId}/tables/${tableId}`, {
      method: 'DELETE',
    }),
};

// ---------- Families ----------

export const familiesApi = {
  list: async (eventId: string, signal?: AbortSignal): Promise<FamilyGroup[]> => {
    const dtos = await apiRequest<BackendFamilyGroupDto[]>(`/events/${eventId}/families`, { signal });
    return dtos.map(mapBackendFamily);
  },
  create: async (eventId: string, family: Omit<FamilyGroup, 'id' | 'eventId'>): Promise<FamilyGroup> => {
    const dto = await apiRequest<BackendFamilyGroupDto>(`/events/${eventId}/families`, {
      method: 'POST',
      body: {
        name: family.name,
        side: family.side,
        prioritizeTogether: family.prioritizeTogether,
        allowAdjacentSplit: family.allowAdjacentSplit,
        description: family.notes ?? null,
      },
    });
    return mapBackendFamily(dto);
  },
  update: async (eventId: string, familyId: string, updates: Partial<FamilyGroup>) => {
    const dto = await apiRequest<BackendFamilyGroupDto>(`/events/${eventId}/families/${familyId}`, {
      method: 'PATCH',
      body: {
        ...(updates.name === undefined ? {} : { name: updates.name }),
        ...(updates.side === undefined ? {} : { side: updates.side }),
        ...(updates.prioritizeTogether === undefined
          ? {}
          : { prioritizeTogether: updates.prioritizeTogether }),
        ...(updates.allowAdjacentSplit === undefined
          ? {}
          : { allowAdjacentSplit: updates.allowAdjacentSplit }),
        ...(updates.notes === undefined ? {} : { description: updates.notes }),
      },
    });
    return mapBackendFamily(dto);
  },
  remove: (eventId: string, familyId: string) =>
    apiRequest<{ deleted: boolean }>(`/events/${eventId}/families/${familyId}`, {
      method: 'DELETE',
    }),
};

// ---------- Guests ----------

export const guestsApi = {
  list: async (eventId: string, signal?: AbortSignal): Promise<Guest[]> => {
    const dtos = await apiRequest<BackendGuestDto[]>(`/events/${eventId}/guests`, { signal });
    return dtos.map((g) => mapBackendGuest(g));
  },
  create: async (eventId: string, guest: Omit<Guest, 'id' | 'eventId'>): Promise<Guest> => {
    const dto = await apiRequest<BackendGuestDto>(`/events/${eventId}/guests`, {
      method: 'POST',
      body: {
        familyGroupId: guest.familyId || null,
        fullName: guest.fullName,
        invitationCode: guest.invitationCode || null,
        email: guest.email || null,
        phone: guest.phone || null,
        ageCategory: guest.ageCategory,
        category: guest.category,
        isElderly: guest.ageCategory === 'Elderly',
        requiresAccessibility: guest.wheelchairRequired,
        requiresDraughtFreeSeat: guest.warmSeatingPreferred,
        isVip: guest.isVip,
        preferredCompanionIds: guest.preferredCompanions,
        rsvpStatus: toBeRsvpStatus(guest.rsvpStatus),
        notes: guest.specialNotes || null,
      },
    });
    return mapBackendGuest(dto);
  },
  update: async (eventId: string, guestId: string, updates: Partial<Guest>): Promise<Guest> => {
    const payload: Record<string, unknown> = {};
    if (updates.familyId !== undefined) payload['familyGroupId'] = updates.familyId || null;
    if (updates.fullName !== undefined) payload['fullName'] = updates.fullName;
    if (updates.email !== undefined) payload['email'] = updates.email || null;
    if (updates.phone !== undefined) payload['phone'] = updates.phone || null;
    if (updates.ageCategory !== undefined) {
      payload['ageCategory'] = updates.ageCategory;
      payload['isElderly'] = updates.ageCategory === 'Elderly';
    }
    if (updates.category !== undefined) payload['category'] = updates.category;
    if (updates.wheelchairRequired !== undefined) {
      payload['requiresAccessibility'] = updates.wheelchairRequired;
    }
    if (updates.warmSeatingPreferred !== undefined) {
      payload['requiresDraughtFreeSeat'] = updates.warmSeatingPreferred;
    }
    if (updates.isVip !== undefined) payload['isVip'] = updates.isVip;
    if (updates.rsvpStatus !== undefined) payload['rsvpStatus'] = toBeRsvpStatus(updates.rsvpStatus);
    if (updates.specialNotes !== undefined) payload['notes'] = updates.specialNotes || null;
    const dto = await apiRequest<BackendGuestDto>(`/events/${eventId}/guests/${guestId}`, {
      method: 'PATCH',
      body: payload,
    });
    return mapBackendGuest(dto);
  },
  remove: (eventId: string, guestId: string) =>
    apiRequest<{ deleted: boolean }>(`/events/${eventId}/guests/${guestId}`, {
      method: 'DELETE',
    }),
  bulkRsvp: (eventId: string, guestIds: string[], status: RsvpStatus) =>
    apiRequest<{ updatedCount: number }>(`/events/${eventId}/guests/bulk-rsvp`, {
      method: 'PATCH',
      body: { guestIds, rsvpStatus: toBeRsvpStatus(status) },
    }),
  bulkDelete: (eventId: string, guestIds: string[]) =>
    apiRequest<{ deletedCount: number }>(`/events/${eventId}/guests/bulk-delete`, {
      method: 'POST',
      body: { guestIds },
    }),
  importBulk: (eventId: string, guests: Guest[]) =>
    apiRequest<{ importedCount: number; guests: BackendGuestDto[] }>(
      `/events/${eventId}/guests/import`,
      {
        method: 'POST',
        body: {
          guests: guests.map((g) => ({
            fullName: g.fullName,
            familyName: g.familyName,
            email: g.email || null,
            phone: g.phone || null,
            ageCategory: g.ageCategory,
            category: g.category,
            isElderly: g.ageCategory === 'Elderly',
            requiresAccessibility: g.wheelchairRequired,
            requiresDraughtFreeSeat: g.warmSeatingPreferred,
            isVip: g.isVip,
            rsvpStatus: toBeRsvpStatus(g.rsvpStatus),
            notes: g.specialNotes || null,
          })),
        },
      },
    ),
  toggleCheckIn: async (eventId: string, guestId: string, checkedIn?: boolean): Promise<Guest> => {
    const dto = await apiRequest<BackendGuestDto>(`/events/${eventId}/guests/${guestId}/check-in`, {
      method: 'PATCH',
      body: checkedIn === undefined ? {} : { checkedIn },
    });
    return mapBackendGuest(dto);
  },
};

// ---------- Constraints ----------

export const constraintsApi = {
  list: async (eventId: string, signal?: AbortSignal): Promise<ConflictPair[]> => {
    const dtos = await apiRequest<BackendConstraintDto[]>(`/events/${eventId}/constraints`, { signal });
    return dtos
      .filter((c) => c.constraintType === 'SEPARATE')
      .map(mapBackendConstraintToConflict);
  },
  createSeparate: async (
    eventId: string,
    guestAId: string,
    guestBId: string,
    reason?: string,
  ): Promise<ConflictPair> => {
    const dto = await apiRequest<BackendConstraintDto>(`/events/${eventId}/constraints`, {
      method: 'POST',
      body: {
        guestAId,
        guestBId,
        constraintType: 'SEPARATE',
        reason: reason?.trim() || null,
      },
    });
    return mapBackendConstraintToConflict(dto);
  },
  remove: (eventId: string, constraintId: string) =>
    apiRequest<{ deleted: boolean }>(`/events/${eventId}/constraints/${constraintId}`, {
      method: 'DELETE',
    }),
};

// ---------- Seating Plans & Optimization ----------

export const seatingApi = {
  getActivePlan: async (
    eventId: string,
    signal?: AbortSignal,
  ): Promise<{ plan: BackendSeatingPlanDto | null; assignments: Record<string, SeatingAssignment> }> => {
    const plan = await apiRequest<BackendSeatingPlanDto | null>(`/events/${eventId}/plans/active`, {
      signal,
    });
    return {
      plan,
      assignments: plan ? mapBackendAssignments(plan.assignments) : {},
    };
  },
  runOptimization: (
    eventId: string,
    jobType: 'INITIAL' | 'REOPTIMIZATION' = 'INITIAL',
    preserveExistingWhenValid = false,
  ) =>
    apiRequest<{
      job: BackendOptimizationJobDto;
      plan: BackendSeatingPlanDto;
      result: Record<string, unknown>;
    }>(`/events/${eventId}/optimize`, {
      method: 'POST',
      body: { jobType, preserveExistingWhenValid },
    }),
  assignSeat: (eventId: string, planId: string, guestId: string, tableId: string, locked?: boolean) =>
    apiRequest<BackendSeatingAssignmentDto>(`/events/${eventId}/plans/${planId}/assignments`, {
      method: 'POST',
      body: { guestId, tableId, ...(locked === undefined ? {} : { locked }) },
    }),
  swapSeats: (eventId: string, planId: string, guestAId: string, guestBId: string) =>
    apiRequest<{ swapped: boolean }>(`/events/${eventId}/plans/${planId}/swap`, {
      method: 'POST',
      body: { guestAId, guestBId },
    }),
  removeAssignment: (eventId: string, planId: string, guestId: string) =>
    apiRequest<{ deleted: boolean }>(`/events/${eventId}/plans/${planId}/assignments/${guestId}`, {
      method: 'DELETE',
    }),
  approvePlan: (eventId: string, planId: string) =>
    apiRequest<BackendSeatingPlanDto>(`/events/${eventId}/plans/${planId}/approve`, {
      method: 'POST',
    }),
  listJobs: (eventId: string, signal?: AbortSignal) =>
    apiRequest<BackendOptimizationJobDto[]>(`/events/${eventId}/optimization-jobs`, { signal }),
  getJobStatus: (eventId: string, jobId: string) =>
    apiRequest<BackendOptimizationJobDto>(`/events/${eventId}/optimization-jobs/${jobId}`),
  publishPlan: (eventId: string, planId: string) =>
    apiRequest<BackendSeatingPlanDto>(`/events/${eventId}/plans/${planId}/publish`, {
      method: 'POST',
    }),
  archivePlan: (eventId: string, planId: string) =>
    apiRequest<BackendSeatingPlanDto>(`/events/${eventId}/plans/${planId}/archive`, {
      method: 'POST',
    }),
};

// ---------- Public Table Finder ----------

export interface PublicLookupResult {
  guestName: string;
  familyName: string | null;
  invitationCode: string | null;
  rsvpStatus: 'CONFIRMED' | 'PENDING' | 'DECLINED';
  seat: {
    tableName: string;
    tableNumber: number;
    seatNumber: number;
    zone: 'WARM' | 'NEUTRAL' | 'COLD';
    isAccessible: boolean;
    positionX: number | null;
    positionY: number | null;
  } | null;
}

export const publicApi = {
  lookupSeat: (eventId: string, code: string) =>
    apiRequest<PublicLookupResult>(
      `/public/events/${eventId}/lookup?code=${encodeURIComponent(code)}`,
      { requiresAuth: false },
    ),
};

// ---------- Legacy Service Contract Adapters ----------

export const awsEventService: EventService = {
  listEvents: () => eventsApi.list(),
  createEvent: async (event) => (await eventsApi.create(event)).event,
};

export const awsGuestService: GuestService = {
  listGuests: (eventId) => guestsApi.list(eventId),
  createGuest: (eventId, guest) => guestsApi.create(eventId, guest),
};

export const awsVenueService: VenueService = {
  getVenue: (eventId) => venueApi.listTables(eventId),
  saveVenue: async (eventId, venue) => {
    await venueApi.saveLayout(
      eventId,
      venue.tables.map((t) => ({
        tableId: t.id,
        positionX: Math.max(0, Math.min(10000, t.x)),
        positionY: Math.max(0, Math.min(10000, t.y)),
      })),
    );
    return venue;
  },
};

export const awsOptimizationService: OptimizationService = {
  startOptimization: async (eventId) => {
    const res = await seatingApi.runOptimization(eventId, 'INITIAL', false);
    return { jobId: res.job.id };
  },
  startReoptimization: async (eventId) => {
    await seatingApi.runOptimization(eventId, 'REOPTIMIZATION', true);
    return null;
  },
  getJobStatus: async (): Promise<OptimizationJobStatus> => {
    throw new Error(
      'Use seatingApi.getJobStatus(eventId, jobId) with an eventId to fetch real optimization job status.',
    );
  },
};
