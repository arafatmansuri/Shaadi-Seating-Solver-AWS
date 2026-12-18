export type EventStatus = 'Planning' | 'Active' | 'Completed' | 'Archived';
export type EventType =
  | 'Winter Reception'
  | 'Sangeet Gala'
  | 'Wedding Ceremony'
  | 'Mehendi Luncheon';

export interface WeddingEvent {
  id: string;
  name: string;
  coupleTitle: string;
  date: string;
  startTime: string;
  venueName: string;
  venueAddress: string;
  eventType: EventType;
  expectedGuestCount: number;
  totalTables: number;
  notes: string;
  status: EventStatus;
  createdAt: string;
}

export type AgeCategory = 'Child' | 'Adult' | 'Elderly';
export type GuestCategory =
  | 'Bride Family'
  | 'Groom Family'
  | 'VIP'
  | 'Close Friends'
  | 'Colleagues'
  | 'Vendors & Dignitaries';
export type RsvpStatus = 'Confirmed' | 'Pending' | 'Declined';

export interface Guest {
  id: string;
  eventId: string;
  invitationCode: string;
  fullName: string;
  familyId: string;
  familyName: string;
  ageCategory: AgeCategory;
  category: GuestCategory;
  email?: string;
  phone?: string;
  rsvpStatus: RsvpStatus;
  wheelchairRequired: boolean;
  warmSeatingPreferred: boolean;
  isVip: boolean;
  preferredCompanions: string[]; // guest IDs
  avoidGuestIds: string[]; // guest IDs (mandatory separation)
  specialNotes?: string;
  checkedIn: boolean;
  checkedInAt?: string;
}

export interface FamilyGroup {
  id: string;
  eventId: string;
  name: string;
  side: 'Bride' | 'Groom' | 'Mutual';
  prioritizeTogether: boolean;
  allowAdjacentSplit: boolean;
  notes?: string;
}

export type TableZone = 'warm' | 'accessible' | 'standard' | 'cold';

export interface VenueTable {
  id: string;
  eventId: string;
  name: string;
  tableNumber: number;
  capacity: number;
  x: number;
  y: number;
  radius: number;
  zone: TableZone;
  isWarm: boolean;
  isAccessible: boolean;
  isColdDraught: boolean;
  isVipPreferred: boolean;
  locked: boolean;
}

export interface VenueFeature {
  id: string;
  type: 'stage' | 'entrance' | 'exit' | 'heater' | 'pathway' | 'warmZone' | 'coldZone';
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
}

export interface VenueLayout {
  eventId: string;
  canvasWidth: number;
  canvasHeight: number;
  tables: VenueTable[];
  features: VenueFeature[];
}

export type HardConstraintType =
  | 'max_capacity'
  | 'one_seat_per_guest'
  | 'confirmed_only'
  | 'wheelchair_access'
  | 'mandatory_separation'
  | 'locked_assignment';

export type SoftConstraintType =
  | 'family_together'
  | 'elderly_warm_seating'
  | 'preferred_companions'
  | 'vip_location'
  | 'seating_stability'
  | 'split_family_nearby';

export interface ConflictPair {
  id: string;
  eventId: string;
  guestAId: string;
  guestBId: string;
  reason: string;
  mandatory: true;
  createdAt: string;
}

export interface ConstraintWeights {
  familyCohesion: number; // default 30
  warmSeating: number; // default 25
  preferredCompanions: number; // default 15
  vipPreferences: number; // default 10
  seatingStability: number; // default 20
}

export interface SeatingAssignment {
  guestId: string;
  tableId: string;
  seatNumber: number;
  locked: boolean;
  explanation: string;
}

export interface ConstraintViolation {
  type: HardConstraintType;
  severity: 'error';
  message: string;
  guestIds: string[];
  tableId?: string;
}

export interface PreferenceSatisfaction {
  category: SoftConstraintType;
  label: string;
  satisfied: number;
  total: number;
  percentage: number | null; // null if inapplicable
}

export interface OptimizationBreakdown {
  overallScore: number;
  isHardValid: boolean;
  hardViolations: ConstraintViolation[];
  preferences: PreferenceSatisfaction[];
  assignedCount: number;
  unassignedCount: number;
  movedCount: number;
  familiesTogetherCount: number;
  totalFamiliesWithMultipleConfirmed: number;
  accessibleAccommodated: number;
  accessibleRequired: number;
  warmSatisfied: number;
  warmPreferred: number;
}

export interface UnassignedReason {
  guestId: string;
  guestName: string;
  reason: string;
}

export interface OptimizationRun {
  id: string;
  eventId: string;
  timestamp: string;
  trigger: 'initial' | 'manual' | 'reoptimize' | 'rsvp_simulation' | 'scenario';
  status: 'Valid Plan' | 'Partial Plan (Unassigned Guests)' | 'Constraint Conflict';
  durationMs: number;
  breakdown: OptimizationBreakdown;
  assignments: Record<string, SeatingAssignment>; // keyed by guestId
  unassigned: UnassignedReason[];
  changedAssignments: {
    guestId: string;
    guestName: string;
    fromTableId: string | null;
    fromTableName: string | null;
    toTableId: string | null;
    toTableName: string | null;
  }[];
  warnings: string[];
  workflowStages: string[];
}

export interface ReoptimizationProposal {
  id: string;
  eventId: string;
  createdAt: string;
  description: string;
  proposedRun: OptimizationRun;
  movedGuests: OptimizationRun['changedAssignments'];
  unsatisfiedPreferences: string[];
  newlySeatedGuests: string[];
}

export interface ActivityEntry {
  id: string;
  eventId: string;
  type: 'rsvp' | 'guest' | 'optimization' | 'conflict' | 'checkin' | 'venue';
  title: string;
  description: string;
  timestamp: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  organization: string;
  email: string;
  phone?: string;
  role: string;
  isDemo: boolean;
}

export interface AppSettings {
  organizationName: string;
  defaultTableCapacity: number;
  autoValidateOnMove: boolean;
  showTableTooltips: boolean;
  compactTables: boolean;
  notifyOnRsvp: boolean;
  notifyOnConflicts: boolean;
  weights: ConstraintWeights;
}

export type ScenarioId =
  | 'default'
  | 'insufficient-capacity'
  | 'insufficient-accessible'
  | 'conflicting-locks'
  | 'oversized-family'
  | 'last-minute-cancellations'
  | 'all-seats-occupied';
