import type {
  AuthUser,
  ConflictPair,
  ConstraintWeights,
  Guest,
  OptimizationRun,
  ReoptimizationProposal,
  RsvpStatus,
  SeatingAssignment,
  VenueLayout,
  WeddingEvent,
} from '@/types';

export interface OptimizationJobStatus {
  jobId: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'INFEASIBLE' | 'STALE';
  stage: string;
  result?: OptimizationRun;
  error?: string;
}

export interface AuthService {
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
}

export interface EventService {
  listEvents(): Promise<WeddingEvent[]>;
  createEvent(event: Omit<WeddingEvent, 'id' | 'createdAt'>): Promise<WeddingEvent>;
}

export interface GuestService {
  listGuests(eventId: string): Promise<Guest[]>;
  createGuest(eventId: string, guest: Omit<Guest, 'id' | 'eventId'>): Promise<Guest>;
}

export interface VenueService {
  getVenue(eventId: string): Promise<VenueLayout>;
  saveVenue(eventId: string, venue: VenueLayout): Promise<VenueLayout>;
}

export interface ConstraintService {
  listConflicts(eventId: string): Promise<ConflictPair[]>;
  updateWeights(eventId: string, weights: ConstraintWeights): Promise<void>;
}

export interface SeatingService {
  getAssignments(eventId: string): Promise<Record<string, SeatingAssignment>>;
}

export interface RSVPService {
  updateRsvp(guestId: string, status: RsvpStatus): Promise<void>;
}

export interface OptimizationService {
  startOptimization(eventId: string): Promise<{ jobId: string }>;
  startReoptimization(eventId: string): Promise<ReoptimizationProposal | null>;
  getJobStatus(jobId: string): Promise<OptimizationJobStatus>;
}

export interface ReportService {
  exportGuestsCsv(guests: Guest[]): void;
  exportSeatingCsv(
    guests: Guest[],
    venue: VenueLayout,
    assignments: Record<string, SeatingAssignment>,
  ): void;
}
