import { APP_CONFIG } from '@/config/env';
import type {
  EventService,
  GuestService,
  OptimizationJobStatus,
  OptimizationService,
  VenueService,
} from '@/services/contracts';
import type { Guest, VenueLayout, WeddingEvent } from '@/types';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!APP_CONFIG.apiBaseUrl) {
    throw new Error(
      'VITE_API_BASE_URL is not configured. Switch VITE_APP_MODE=demo or configure API Gateway endpoint.',
    );
  }
  const res = await fetch(`${APP_CONFIG.apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`API Gateway request failed (${res.status}): ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export const awsEventService: EventService = {
  listEvents: () => apiFetch<WeddingEvent[]>('/events'),
  createEvent: (event) =>
    apiFetch<WeddingEvent>('/events', {
      method: 'POST',
      body: JSON.stringify(event),
    }),
};

export const awsGuestService: GuestService = {
  listGuests: (eventId) => apiFetch<Guest[]>(`/events/${eventId}/guests`),
  createGuest: (eventId, guest) =>
    apiFetch<Guest>(`/events/${eventId}/guests`, {
      method: 'POST',
      body: JSON.stringify(guest),
    }),
};

export const awsVenueService: VenueService = {
  getVenue: (eventId) => apiFetch<VenueLayout>(`/events/${eventId}/venue`),
  saveVenue: (eventId, venue) =>
    apiFetch<VenueLayout>(`/events/${eventId}/venue`, {
      method: 'PUT',
      body: JSON.stringify(venue),
    }),
};

export const awsOptimizationService: OptimizationService = {
  startOptimization: (eventId) =>
    apiFetch<{ jobId: string }>(`/events/${eventId}/optimize`, { method: 'POST' }),
  startReoptimization: async (eventId) => {
    await apiFetch<{ jobId: string }>(`/events/${eventId}/reoptimize`, { method: 'POST' });
    return null;
  },
  getJobStatus: (jobId) => apiFetch<OptimizationJobStatus>(`/optimization/${jobId}`),
};
