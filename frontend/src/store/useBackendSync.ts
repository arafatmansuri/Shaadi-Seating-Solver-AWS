import * as React from 'react';
import { create } from 'zustand';
import { isBackendMode } from '@/config/env';
import { ApiClientError } from '@/services/api/apiClient';
import {
  constraintsApi,
  eventsApi,
  familiesApi,
  guestsApi,
  seatingApi,
  venueApi,
} from '@/services/api/awsServices';
import type { BackendOptimizationJobDto } from '@/services/api/mappers';
import { useAuthStore } from '@/store/useAuthStore';
import { useWeddingStore } from '@/store/useWeddingStore';

interface BackendPlanMetaState {
  activePlanId: string | null;
  activePlanStatus: 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED' | null;
  jobs: BackendOptimizationJobDto[];
  isLoading: boolean;
  error: string | null;
  setMeta: (partial: Partial<Omit<BackendPlanMetaState, 'setMeta'>>) => void;
}

export const useBackendPlanStore = create<BackendPlanMetaState>((set) => ({
  activePlanId: null,
  activePlanStatus: null,
  jobs: [],
  isLoading: false,
  error: null,
  setMeta: (partial) => set(partial),
}));

export async function refreshBackendEvents(signal?: AbortSignal) {
  if (!isBackendMode()) return;
  const setMeta = useBackendPlanStore.getState().setMeta;
  setMeta({ isLoading: true, error: null });
  try {
    const events = await eventsApi.list(signal);
    if (signal?.aborted) return;
    useWeddingStore.setState((state) => {
      const nextActive = events.some((e) => e.id === state.activeEventId)
        ? state.activeEventId
        : (events[0]?.id ?? '');
      return { events, activeEventId: nextActive };
    });
  } catch (err) {
    if (signal?.aborted) return;
    setMeta({ error: err instanceof Error ? err.message : 'Failed to load events from backend.' });
  } finally {
    if (!signal?.aborted) setMeta({ isLoading: false });
  }
}

export async function refreshBackendEventDetails(eventId: string, signal?: AbortSignal) {
  if (!isBackendMode() || !eventId) return;
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId);
  if (!isUuid) return;

  const setMeta = useBackendPlanStore.getState().setMeta;
  setMeta({ isLoading: true, error: null });
  try {
    const allowForbidden = <T,>(promise: Promise<T>, fallback: T): Promise<T> =>
      promise.catch((err: unknown) => {
        if (err instanceof ApiClientError && err.status === 403) return fallback;
        throw err;
      });

    const [venue, guestsRaw, families, constraints, activePlan, jobs] = await Promise.all([
      venueApi.listTables(eventId, signal),
      guestsApi.list(eventId, signal),
      allowForbidden(familiesApi.list(eventId, signal), []),
      allowForbidden(constraintsApi.list(eventId, signal), []),
      seatingApi.getActivePlan(eventId, signal),
      allowForbidden(seatingApi.listJobs(eventId, signal), []),
    ]);
    if (signal?.aborted) return;

    // Hydrate avoidGuestIds on each guest from loaded SEPARATE constraints.
    const avoidMap = new Map<string, string[]>();
    for (const c of constraints) {
      const a = avoidMap.get(c.guestAId) ?? [];
      if (!a.includes(c.guestBId)) a.push(c.guestBId);
      avoidMap.set(c.guestAId, a);
      const b = avoidMap.get(c.guestBId) ?? [];
      if (!b.includes(c.guestAId)) b.push(c.guestAId);
      avoidMap.set(c.guestBId, b);
    }
    const guests = guestsRaw.map((g) => ({
      ...g,
      avoidGuestIds: avoidMap.get(g.id) ?? [],
    }));

    setMeta({
      activePlanId: activePlan.plan?.id ?? null,
      activePlanStatus: activePlan.plan?.status ?? null,
      jobs,
    });

    useWeddingStore.setState((state) => ({
      venuesByEvent: { ...state.venuesByEvent, [eventId]: venue },
      guestsByEvent: { ...state.guestsByEvent, [eventId]: guests },
      familiesByEvent: { ...state.familiesByEvent, [eventId]: families },
      conflictsByEvent: { ...state.conflictsByEvent, [eventId]: constraints },
      assignmentsByEvent: { ...state.assignmentsByEvent, [eventId]: activePlan.assignments },
    }));
  } catch (err) {
    if (signal?.aborted) return;
    setMeta({ error: err instanceof Error ? err.message : 'Failed to load event data from backend.' });
  } finally {
    if (!signal?.aborted) setMeta({ isLoading: false });
  }
}

/**
 * Hydrates Zustand domain state from the real backend API when VITE_APP_MODE=aws.
 * Leaves demo mode completely untouched. Surfaces API errors explicitly without
 * ever falling back silently to synthetic mock data.
 */
export function useBackendSync() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const activePlanId = useBackendPlanStore((s) => s.activePlanId);
  const activePlanStatus = useBackendPlanStore((s) => s.activePlanStatus);
  const isLoading = useBackendPlanStore((s) => s.isLoading);
  const error = useBackendPlanStore((s) => s.error);

  React.useEffect(() => {
    if (!isBackendMode() || !isAuthenticated || !accessToken) return;
    const controller = new AbortController();
    void refreshBackendEvents(controller.signal);
    return () => controller.abort();
  }, [accessToken, isAuthenticated]);

  React.useEffect(() => {
    if (!isBackendMode() || !isAuthenticated || !accessToken || !activeEventId) return;
    const controller = new AbortController();
    void refreshBackendEventDetails(activeEventId, controller.signal);
    return () => controller.abort();
  }, [accessToken, activeEventId, isAuthenticated]);

  return {
    isBackend: isBackendMode(),
    isLoading,
    error,
    activePlanId,
    activePlanStatus,
    refreshEvents: refreshBackendEvents,
    refreshActiveEvent: () => refreshBackendEventDetails(activeEventId),
  };
}
