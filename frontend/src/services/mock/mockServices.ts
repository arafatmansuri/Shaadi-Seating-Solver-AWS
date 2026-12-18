import { useAuthStore } from '@/store/useAuthStore';
import { useWeddingStore } from '@/store/useWeddingStore';
import type {
  AuthService,
  ConstraintService,
  EventService,
  GuestService,
  OptimizationJobStatus,
  OptimizationService,
  ReportService,
  RSVPService,
  SeatingService,
  VenueService,
} from '@/services/contracts';
import { exportGuestsToCsv, exportSeatingToCsv } from '@/utils/exportHelpers';

export const mockAuthService: AuthService = {
  async signIn(email, password) {
    await useAuthStore.getState().login(email, password);
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('Authentication failed.');
    return user;
  },
  async signOut() {
    useAuthStore.getState().logout();
  },
};

export const mockEventService: EventService = {
  async listEvents() {
    return useWeddingStore.getState().events;
  },
  async createEvent(event) {
    return useWeddingStore.getState().addEvent(event);
  },
};

export const mockGuestService: GuestService = {
  async listGuests(eventId) {
    return useWeddingStore.getState().guestsByEvent[eventId] ?? [];
  },
  async createGuest(_eventId, guest) {
    const res = useWeddingStore.getState().addGuest(guest);
    if (!res.ok || !res.guest) throw new Error(res.error ?? 'Failed to add guest.');
    return res.guest;
  },
};

export const mockVenueService: VenueService = {
  async getVenue(eventId) {
    const venue = useWeddingStore.getState().venuesByEvent[eventId];
    if (!venue) throw new Error('Venue not found.');
    return venue;
  },
  async saveVenue(_eventId, venue) {
    return venue;
  },
};

export const mockConstraintService: ConstraintService = {
  async listConflicts(eventId) {
    return useWeddingStore.getState().conflictsByEvent[eventId] ?? [];
  },
  async updateWeights(_eventId, weights) {
    useWeddingStore.getState().updateWeights(weights);
  },
};

export const mockSeatingService: SeatingService = {
  async getAssignments(eventId) {
    return useWeddingStore.getState().assignmentsByEvent[eventId] ?? {};
  },
};

export const mockRsvpService: RSVPService = {
  async updateRsvp(guestId, status) {
    useWeddingStore.getState().updateGuest(guestId, { rsvpStatus: status });
  },
};

const localJobs = new Map<string, OptimizationJobStatus>();

export const mockOptimizationService: OptimizationService = {
  async startOptimization(eventId) {
    const store = useWeddingStore.getState();
    store.setActiveEvent(eventId);
    const run = store.runOptimization('manual');
    const jobId = `local-job-${run.id}`;
    localJobs.set(jobId, {
      jobId,
      status: 'SUCCEEDED',
      stage: 'Review Results',
      result: run,
    });
    return { jobId };
  },
  async startReoptimization(eventId) {
    const store = useWeddingStore.getState();
    store.setActiveEvent(eventId);
    return store.simulateLastMinuteRsvp();
  },
  async getJobStatus(jobId) {
    return (
      localJobs.get(jobId) ?? {
        jobId,
        status: 'FAILED',
        stage: 'Unknown',
        error: 'Job not found in local demonstration queue.',
      }
    );
  },
};

export const mockReportService: ReportService = {
  exportGuestsCsv: exportGuestsToCsv,
  exportSeatingCsv: exportSeatingToCsv,
};
