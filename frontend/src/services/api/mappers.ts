import type {
  AgeCategory,
  AuthUser,
  ConflictPair,
  EventStatus,
  FamilyGroup,
  Guest,
  GuestCategory,
  OptimizationRun,
  RsvpStatus,
  SeatingAssignment,
  TableZone,
  VenueFeature,
  VenueLayout,
  VenueTable,
  WeddingEvent,
} from '@/types';

// ---------- Backend DTO Types ----------

export type BackendEventStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type BackendEventRole = 'ADMIN' | 'HOST' | 'STAFF';
export type BackendRsvpStatus = 'CONFIRMED' | 'PENDING' | 'DECLINED';
export type BackendTableZone = 'WARM' | 'NEUTRAL' | 'COLD';

export interface BackendMembershipDto {
  role: BackendEventRole;
  joinedAt: string;
  event: BackendEventDto;
}

export interface BackendUserProfileDto {
  id: string;
  fullName: string | null;
  email: string | null;
  memberships: BackendMembershipDto[];
}

export interface BackendEventDto {
  id: string;
  name: string;
  description?: string | null;
  weddingDate: string;
  venueName: string;
  venueAddress?: string | null;
  venueCapacity: number;
  status: BackendEventStatus;
  seatingInputVersion?: number;
  createdAt?: string;
}

export interface BackendJoinCodeIssuedDto {
  role: 'HOST' | 'STAFF';
  code: string;
  expiresAt: string;
}

export interface BackendVenueTableDto {
  id: string;
  eventId: string;
  name?: string | null;
  tableNumber: number;
  capacity: number;
  zone: BackendTableZone;
  isAccessible: boolean;
  accessibleSeatCapacity: number;
  nearDraught: boolean;
  isVipPreferred?: boolean;
  locked?: boolean;
  positionX?: number | null;
  positionY?: number | null;
}

export interface BackendFamilyGroupDto {
  id: string;
  eventId: string;
  name: string;
  side?: 'Bride' | 'Groom' | 'Mutual' | null;
  prioritizeTogether?: boolean;
  allowAdjacentSplit?: boolean;
  description?: string | null;
}

export interface BackendGuestDto {
  id: string;
  eventId: string;
  familyGroupId: string | null;
  familyGroup?: { id: string; name: string } | null;
  fullName: string;
  invitationCode?: string | null;
  email?: string | null;
  phone?: string | null;
  ageCategory?: AgeCategory | null;
  category?: GuestCategory | null;
  isElderly: boolean;
  requiresAccessibility: boolean;
  requiresDraughtFreeSeat: boolean;
  isVip?: boolean;
  preferredCompanionIds?: string[];
  rsvpStatus: BackendRsvpStatus;
  notes?: string | null;
  checkedIn?: boolean;
  checkedInAt?: string | null;
}

export interface BackendConstraintDto {
  id: string;
  eventId: string;
  guestAId: string;
  guestBId: string;
  constraintType: 'TOGETHER' | 'SEPARATE';
  reason?: string | null;
  createdAt: string;
}

export interface BackendSeatingAssignmentDto {
  id: string;
  eventId: string;
  planId: string;
  guestId: string;
  tableId: string;
  seatNumber?: number | null;
  locked?: boolean;
  assignmentReason?: string | null;
}

export interface BackendSeatingPlanDto {
  id: string;
  eventId: string;
  version: number;
  status: 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
  score: number | null;
  inputVersion: number;
  createdAt: string;
  approvedAt: string | null;
  publishedAt: string | null;
  assignments: BackendSeatingAssignmentDto[];
}

export interface BackendOptimizationJobDto {
  id: string;
  eventId: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'INFEASIBLE' | 'STALE';
  jobType: 'INITIAL' | 'REOPTIMIZATION';
  inputVersion: number;
  resultPlanId: string | null;
  errorDetails?: Record<string, unknown> | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  resultRun?: OptimizationRun | null;
}

export interface BackendVenueFeatureDto {
  id: string;
  type: VenueFeature['type'];
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
}

// ---------- Status / Enum Mappers ----------

export function toFeEventStatus(status: BackendEventStatus): EventStatus {
  switch (status) {
    case 'ACTIVE':
      return 'Active';
    case 'COMPLETED':
      return 'Completed';
    case 'ARCHIVED':
      return 'Archived';
    default:
      return 'Planning';
  }
}

export function toBeEventStatus(status: EventStatus): BackendEventStatus {
  switch (status) {
    case 'Active':
      return 'ACTIVE';
    case 'Completed':
      return 'COMPLETED';
    case 'Archived':
      return 'ARCHIVED';
    default:
      return 'DRAFT';
  }
}

export function toFeRsvpStatus(status: BackendRsvpStatus): RsvpStatus {
  switch (status) {
    case 'CONFIRMED':
      return 'Confirmed';
    case 'DECLINED':
      return 'Declined';
    default:
      return 'Pending';
  }
}

export function toBeRsvpStatus(status: RsvpStatus): BackendRsvpStatus {
  switch (status) {
    case 'Confirmed':
      return 'CONFIRMED';
    case 'Declined':
      return 'DECLINED';
    default:
      return 'PENDING';
  }
}

export function toFeTableZone(dto: Pick<BackendVenueTableDto, 'zone' | 'isAccessible'>): TableZone {
  if (dto.zone === 'WARM') return 'warm';
  if (dto.zone === 'COLD') return 'cold';
  if (dto.isAccessible) return 'accessible';
  return 'standard';
}

export function toBeTableZone(zone: TableZone): BackendTableZone {
  if (zone === 'warm') return 'WARM';
  if (zone === 'cold') return 'COLD';
  return 'NEUTRAL';
}

// ---------- Domain Mappers ----------

export function mapUserProfileToAuthUser(
  dto: BackendUserProfileDto,
  activeEventId?: string,
): AuthUser {
  const matchedMembership =
    (activeEventId ? dto.memberships.find((m) => m.event.id === activeEventId) : undefined) ??
    dto.memberships[0];

  return {
    id: dto.id,
    fullName: dto.fullName ?? dto.email?.split('@')[0] ?? 'Wedding Planner',
    organization: matchedMembership?.event.venueName ?? 'ShaadiSync Events',
    email: dto.email ?? '',
    role: matchedMembership ? matchedMembership.role : 'PLANNER',
    isDemo: false,
  };
}

export function mapBackendEvent(dto: BackendEventDto): WeddingEvent {
  const dt = new Date(dto.weddingDate);
  const isoDate = Number.isNaN(dt.getTime()) ? dto.weddingDate.slice(0, 10) : dt.toISOString().slice(0, 10);
  const startTime = Number.isNaN(dt.getTime()) ? '19:00' : dt.toISOString().slice(11, 16);

  return {
    id: dto.id,
    name: dto.name,
    coupleTitle: dto.name,
    date: isoDate,
    startTime,
    venueName: dto.venueName,
    venueAddress: dto.venueAddress ?? '',
    eventType: 'Winter Reception',
    expectedGuestCount: dto.venueCapacity,
    totalTables: Math.max(1, Math.round(dto.venueCapacity / 10)),
    notes: dto.description ?? '',
    status: toFeEventStatus(dto.status),
    createdAt: dto.createdAt ?? new Date().toISOString(),
  };
}

export function mapEventToBackendCreate(event: Omit<WeddingEvent, 'id' | 'createdAt'>) {
  const timePart = /^\d{2}:\d{2}$/.test(event.startTime) ? `${event.startTime}:00.000Z` : '18:00:00.000Z';
  const weddingDate = event.date.includes('T') ? event.date : `${event.date}T${timePart}`;
  return {
    name: event.name.trim(),
    ...(event.notes.trim() ? { description: event.notes.trim() } : {}),
    weddingDate,
    venueName: event.venueName.trim(),
    ...(event.venueAddress.trim() ? { venueAddress: event.venueAddress.trim() } : {}),
    venueCapacity: Math.max(1, Math.round(event.expectedGuestCount)),
    status: toBeEventStatus(event.status),
  };
}

export function mapBackendTable(dto: BackendVenueTableDto, index: number): VenueTable {
  const fallbackX = 120 + (index % 8) * 145;
  const fallbackY = 200 + Math.floor(index / 8) * 130;
  return {
    id: dto.id,
    eventId: dto.eventId,
    name: dto.name?.trim() || `Table ${dto.tableNumber}`,
    tableNumber: dto.tableNumber,
    capacity: dto.capacity,
    x: dto.positionX ?? fallbackX,
    y: dto.positionY ?? fallbackY,
    radius: 42,
    zone: toFeTableZone(dto),
    isWarm: dto.zone === 'WARM',
    isAccessible: dto.isAccessible,
    isColdDraught: dto.nearDraught || dto.zone === 'COLD',
    isVipPreferred: Boolean(dto.isVipPreferred),
    locked: Boolean(dto.locked),
  };
}

export function mapTablesToVenueLayout(
  eventId: string,
  tables: BackendVenueTableDto[],
  features: VenueFeature[] = [],
): VenueLayout {
  return {
    eventId,
    canvasWidth: 1380,
    canvasHeight: 920,
    tables: tables.map((t, i) => mapBackendTable(t, i)),
    features,
  };
}

export function mapBackendFamily(dto: BackendFamilyGroupDto): FamilyGroup {
  return {
    id: dto.id,
    eventId: dto.eventId,
    name: dto.name,
    side: dto.side ?? 'Mutual',
    prioritizeTogether: dto.prioritizeTogether ?? true,
    allowAdjacentSplit: dto.allowAdjacentSplit ?? true,
    notes: dto.description ?? undefined,
  };
}

export function mapBackendGuest(
  dto: BackendGuestDto,
  avoidGuestIds: string[] = [],
): Guest {
  return {
    id: dto.id,
    eventId: dto.eventId,
    invitationCode: dto.invitationCode ?? `SS-${dto.id.slice(0, 8).toUpperCase()}`,
    fullName: dto.fullName,
    familyId: dto.familyGroupId ?? '',
    familyName: dto.familyGroup?.name ?? 'Unassigned',
    ageCategory: dto.ageCategory ?? (dto.isElderly ? 'Elderly' : 'Adult'),
    category: dto.category ?? (dto.isVip ? 'VIP' : 'Bride Family'),
    email: dto.email ?? undefined,
    phone: dto.phone ?? undefined,
    rsvpStatus: toFeRsvpStatus(dto.rsvpStatus),
    wheelchairRequired: dto.requiresAccessibility,
    warmSeatingPreferred: dto.requiresDraughtFreeSeat || dto.isElderly,
    isVip: Boolean(dto.isVip),
    preferredCompanions: dto.preferredCompanionIds ?? [],
    avoidGuestIds,
    specialNotes: dto.notes ?? undefined,
    checkedIn: Boolean(dto.checkedIn),
    checkedInAt: dto.checkedInAt ?? undefined,
  };
}

export function mapBackendConstraintToConflict(dto: BackendConstraintDto): ConflictPair {
  return {
    id: dto.id,
    eventId: dto.eventId,
    guestAId: dto.guestAId,
    guestBId: dto.guestBId,
    reason: dto.reason ?? 'Mandatory separation constraint',
    mandatory: true,
    createdAt: dto.createdAt,
  };
}

export function mapBackendAssignments(
  list: BackendSeatingAssignmentDto[],
): Record<string, SeatingAssignment> {
  const map: Record<string, SeatingAssignment> = {};
  for (const item of list) {
    map[item.guestId] = {
      guestId: item.guestId,
      tableId: item.tableId,
      seatNumber: item.seatNumber ?? 1,
      locked: Boolean(item.locked),
      explanation: item.assignmentReason ?? 'Assigned by seating plan.',
    };
  }
  return map;
}
