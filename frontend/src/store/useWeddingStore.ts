import { create } from 'zustand';
import { APP_CONFIG, isBackendMode } from '@/config/env';
import {
  buildScenarioDataset,
  createDefaultEvents,
  createDefaultVenueLayout,
  createInitialActivities,
  createSyntheticDataset,
  DEFAULT_EVENT_ID,
} from '@/data/syntheticDataset';
import {
  checkMoveValidity,
  computeOptimizationBreakdown,
  createReoptimizationProposal,
  generateGuestExplanation,
  runSeatingOptimization,
} from '@/features/optimization/seatingSolver';
import type {
  ActivityEntry,
  AppSettings,
  ConflictPair,
  ConstraintWeights,
  FamilyGroup,
  Guest,
  OptimizationRun,
  ReoptimizationProposal,
  RsvpStatus,
  ScenarioId,
  SeatingAssignment,
  VenueFeature,
  VenueLayout,
  VenueTable,
  WeddingEvent,
} from '@/types';

const DEFAULT_WEIGHTS: ConstraintWeights = {
  familyCohesion: 30,
  warmSeating: 25,
  preferredCompanions: 15,
  vipPreferences: 10,
  seatingStability: 20,
};

const DEFAULT_SETTINGS: AppSettings = {
  organizationName: 'ShaadiSync Royal Weddings Co.',
  defaultTableCapacity: 10,
  autoValidateOnMove: true,
  showTableTooltips: true,
  compactTables: false,
  notifyOnRsvp: true,
  notifyOnConflicts: true,
  weights: DEFAULT_WEIGHTS,
};

interface PersistedData {
  version: number;
  activeEventId: string;
  activeScenario: ScenarioId;
  events: WeddingEvent[];
  guestsByEvent: Record<string, Guest[]>;
  familiesByEvent: Record<string, FamilyGroup[]>;
  venuesByEvent: Record<string, VenueLayout>;
  conflictsByEvent: Record<string, ConflictPair[]>;
  assignmentsByEvent: Record<string, Record<string, SeatingAssignment>>;
  optimizationHistoryByEvent: Record<string, OptimizationRun[]>;
  activitiesByEvent: Record<string, ActivityEntry[]>;
  settings: AppSettings;
}

function buildFreshSeedState(): PersistedData {
  const events = createDefaultEvents();
  const primary = createSyntheticDataset(DEFAULT_EVENT_ID);
  const primaryVenue = createDefaultVenueLayout(DEFAULT_EVENT_ID);

  // Secondary event gets a smaller starter dataset
  const secondaryVenue = createDefaultVenueLayout('evt-sangeet-gala-2026');
  secondaryVenue.tables = secondaryVenue.tables.slice(0, 25);

  // Pre-compute an initial baseline optimization run? Let's keep initial assignments ready OR generate on demand.
  // Actually, generating a baseline plan on initial load makes Overview charts & Seating Planner immediately populated and impressive,
  // while still letting the user re-run "Generate Seating Plan" anytime!
  const initialRun = runSeatingOptimization({
    eventId: DEFAULT_EVENT_ID,
    guests: primary.guests,
    families: primary.families,
    venue: primaryVenue,
    conflicts: primary.conflicts,
    previousAssignments: {},
    weights: DEFAULT_WEIGHTS,
    trigger: 'initial',
  });

  return {
    version: APP_CONFIG.storageVersion,
    activeEventId: DEFAULT_EVENT_ID,
    activeScenario: 'default',
    events,
    guestsByEvent: {
      [DEFAULT_EVENT_ID]: primary.guests,
      'evt-sangeet-gala-2026': [],
    },
    familiesByEvent: {
      [DEFAULT_EVENT_ID]: primary.families,
      'evt-sangeet-gala-2026': [],
    },
    venuesByEvent: {
      [DEFAULT_EVENT_ID]: primaryVenue,
      'evt-sangeet-gala-2026': secondaryVenue,
    },
    conflictsByEvent: {
      [DEFAULT_EVENT_ID]: primary.conflicts,
      'evt-sangeet-gala-2026': [],
    },
    assignmentsByEvent: {
      [DEFAULT_EVENT_ID]: initialRun.assignments,
      'evt-sangeet-gala-2026': {},
    },
    optimizationHistoryByEvent: {
      [DEFAULT_EVENT_ID]: [initialRun],
      'evt-sangeet-gala-2026': [],
    },
    activitiesByEvent: {
      [DEFAULT_EVENT_ID]: [
        {
          id: 'act-init-opt',
          eventId: DEFAULT_EVENT_ID,
          type: 'optimization',
          title: 'Initial Seating Plan Ready',
          description: `Generated baseline arrangement for ${initialRun.breakdown.assignedCount} confirmed guests across 40 tables.`,
          timestamp: new Date().toISOString(),
        },
        ...createInitialActivities(DEFAULT_EVENT_ID),
      ],
      'evt-sangeet-gala-2026': [],
    },
    settings: DEFAULT_SETTINGS,
  };
}

function buildEmptyBackendState(): PersistedData {
  return {
    version: APP_CONFIG.storageVersion,
    activeEventId: '',
    activeScenario: 'default',
    events: [],
    guestsByEvent: {},
    familiesByEvent: {},
    venuesByEvent: {},
    conflictsByEvent: {},
    assignmentsByEvent: {},
    optimizationHistoryByEvent: {},
    activitiesByEvent: {},
    settings: DEFAULT_SETTINGS,
  };
}

function loadStateFromStorage(): PersistedData {
  if (isBackendMode()) {
    return buildEmptyBackendState();
  }
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) return buildFreshSeedState();
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    if (
      parsed.version !== APP_CONFIG.storageVersion ||
      !Array.isArray(parsed.events) ||
      !parsed.activeEventId ||
      !parsed.guestsByEvent ||
      !parsed.venuesByEvent
    ) {
      localStorage.removeItem(APP_CONFIG.storageKey);
      return buildFreshSeedState();
    }
    return parsed as PersistedData;
  } catch {
    localStorage.removeItem(APP_CONFIG.storageKey);
    return buildFreshSeedState();
  }
}

function saveState(state: PersistedData) {
  if (isBackendMode()) return;
  try {
    localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

interface WeddingStore extends PersistedData {
  undoStack: Record<string, Record<string, SeatingAssignment>[]>;
  redoStack: Record<string, Record<string, SeatingAssignment>[]>;
  pendingProposal: ReoptimizationProposal | null;

  // Event actions
  setActiveEvent: (eventId: string) => void;
  addEvent: (event: Omit<WeddingEvent, 'id' | 'createdAt'>) => WeddingEvent;
  updateEvent: (eventId: string, updates: Partial<WeddingEvent>) => void;
  duplicateEvent: (eventId: string) => WeddingEvent | null;
  deleteEvent: (eventId: string) => void;

  // Guest actions
  addGuest: (guest: Omit<Guest, 'id' | 'eventId' | 'invitationCode' | 'checkedIn'>) => {
    ok: boolean;
    error?: string;
    guest?: Guest;
  };
  updateGuest: (guestId: string, updates: Partial<Guest>) => void;
  deleteGuest: (guestId: string) => void;
  bulkDeleteGuests: (guestIds: string[]) => void;
  bulkUpdateRsvp: (guestIds: string[], status: RsvpStatus) => void;
  importGuestsBulk: (newGuests: Guest[]) => void;

  // Family actions
  addFamily: (family: Omit<FamilyGroup, 'id' | 'eventId'>) => FamilyGroup;
  updateFamily: (familyId: string, updates: Partial<FamilyGroup>) => void;
  deleteFamily: (familyId: string) => void;
  moveGuestToFamily: (guestId: string, targetFamilyId: string) => void;
  updateFamilyRsvp: (familyId: string, status: RsvpStatus) => void;

  // Venue actions
  updateVenueTable: (tableId: string, updates: Partial<VenueTable>) => void;
  addVenueTable: (table: Omit<VenueTable, 'id' | 'eventId'>) => VenueTable;
  deleteVenueTable: (tableId: string) => { ok: boolean; error?: string };
  addVenueFeature: (feature: Omit<VenueFeature, 'id'>) => void;
  updateVenueFeature: (featureId: string, updates: Partial<VenueFeature>) => void;
  deleteVenueFeature: (featureId: string) => void;
  resetVenueLayout: () => void;

  // Constraint actions
  addConflict: (guestAId: string, guestBId: string, reason: string) => { ok: boolean; error?: string };
  deleteConflict: (conflictId: string) => void;
  updateWeights: (weights: ConstraintWeights) => void;

  // Seating interactions
  assignGuestToTable: (guestId: string, tableId: string) => { ok: boolean; reason?: string };
  swapGuests: (guestAId: string, guestBId: string) => { ok: boolean; reason?: string };
  unassignGuest: (guestId: string) => void;
  toggleGuestLock: (guestId: string) => void;
  toggleTableLock: (tableId: string) => void;
  undoSeating: () => void;
  redoSeating: () => void;

  // Optimization & Simulation
  runOptimization: (trigger?: OptimizationRun['trigger'], preserveExisting?: boolean) => OptimizationRun;
  simulateLastMinuteRsvp: () => ReoptimizationProposal | null;
  acceptProposal: () => void;
  rejectProposal: () => void;
  loadScenario: (scenario: ScenarioId) => void;

  // Check-in
  toggleCheckIn: (guestId: string) => void;

  // Settings & Reset
  updateSettings: (updates: Partial<AppSettings>) => void;
  resetDemoData: () => void;
  logActivity: (entry: Omit<ActivityEntry, 'id' | 'timestamp' | 'eventId'>) => void;
}

function extractPersisted(state: WeddingStore): PersistedData {
  return {
    version: state.version,
    activeEventId: state.activeEventId,
    activeScenario: state.activeScenario,
    events: state.events,
    guestsByEvent: state.guestsByEvent,
    familiesByEvent: state.familiesByEvent,
    venuesByEvent: state.venuesByEvent,
    conflictsByEvent: state.conflictsByEvent,
    assignmentsByEvent: state.assignmentsByEvent,
    optimizationHistoryByEvent: state.optimizationHistoryByEvent,
    activitiesByEvent: state.activitiesByEvent,
    settings: state.settings,
  };
}

export const useWeddingStore = create<WeddingStore>((set, get) => {
  const initial = loadStateFromStorage();

  const commit = (updater: (s: WeddingStore) => Partial<WeddingStore>) => {
    set((prev) => {
      const patch = updater(prev);
      const next = { ...prev, ...patch };
      saveState(extractPersisted(next));
      return patch;
    });
  };

  return {
    ...initial,
    undoStack: {},
    redoStack: {},
    pendingProposal: null,

    logActivity: (entry) => {
      commit((s) => {
        const eid = s.activeEventId;
        const list = s.activitiesByEvent[eid] ?? [];
        const newEntry: ActivityEntry = {
          ...entry,
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          eventId: eid,
          timestamp: new Date().toISOString(),
        };
        return {
          activitiesByEvent: {
            ...s.activitiesByEvent,
            [eid]: [newEntry, ...list].slice(0, 60),
          },
        };
      });
    },

    setActiveEvent: (eventId) => {
      commit(() => ({ activeEventId: eventId, pendingProposal: null }));
    },

    addEvent: (payload) => {
      const newEvent: WeddingEvent = {
        ...payload,
        id: `evt-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      const newVenue = createDefaultVenueLayout(newEvent.id);
      newVenue.tables = newVenue.tables.slice(0, Math.max(1, Math.min(40, payload.totalTables)));

      commit((s) => ({
        events: [newEvent, ...s.events],
        activeEventId: newEvent.id,
        guestsByEvent: { ...s.guestsByEvent, [newEvent.id]: [] },
        familiesByEvent: { ...s.familiesByEvent, [newEvent.id]: [] },
        venuesByEvent: { ...s.venuesByEvent, [newEvent.id]: newVenue },
        conflictsByEvent: { ...s.conflictsByEvent, [newEvent.id]: [] },
        assignmentsByEvent: { ...s.assignmentsByEvent, [newEvent.id]: {} },
        optimizationHistoryByEvent: { ...s.optimizationHistoryByEvent, [newEvent.id]: [] },
        activitiesByEvent: {
          ...s.activitiesByEvent,
          [newEvent.id]: [
            {
              id: `act-${Date.now()}`,
              eventId: newEvent.id,
              type: 'venue',
              title: 'Event Created',
              description: `${newEvent.name} initialized with ${newVenue.tables.length} tables.`,
              timestamp: new Date().toISOString(),
            },
          ],
        },
      }));
      return newEvent;
    },

    updateEvent: (eventId, updates) => {
      commit((s) => ({
        events: s.events.map((e) => (e.id === eventId ? { ...e, ...updates } : e)),
      }));
    },

    duplicateEvent: (eventId) => {
      const s = get();
      const src = s.events.find((e) => e.id === eventId);
      if (!src) return null;
      const copyId = `evt-${Date.now()}`;
      const duplicated: WeddingEvent = {
        ...src,
        id: copyId,
        name: `${src.name} (Copy)`,
        status: 'Planning',
        createdAt: new Date().toISOString(),
      };
      const srcVenue = s.venuesByEvent[eventId] ?? createDefaultVenueLayout(copyId);
      commit((prev) => ({
        events: [duplicated, ...prev.events],
        guestsByEvent: {
          ...prev.guestsByEvent,
          [copyId]: (prev.guestsByEvent[eventId] ?? []).map((g) => ({
            ...g,
            eventId: copyId,
            checkedIn: false,
          })),
        },
        familiesByEvent: {
          ...prev.familiesByEvent,
          [copyId]: (prev.familiesByEvent[eventId] ?? []).map((f) => ({ ...f, eventId: copyId })),
        },
        venuesByEvent: {
          ...prev.venuesByEvent,
          [copyId]: { ...srcVenue, eventId: copyId },
        },
        conflictsByEvent: {
          ...prev.conflictsByEvent,
          [copyId]: (prev.conflictsByEvent[eventId] ?? []).map((c) => ({ ...c, eventId: copyId })),
        },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [copyId]: {} },
        optimizationHistoryByEvent: { ...prev.optimizationHistoryByEvent, [copyId]: [] },
        activitiesByEvent: { ...prev.activitiesByEvent, [copyId]: [] },
      }));
      return duplicated;
    },

    deleteEvent: (eventId) => {
      commit((s) => {
        const remaining = s.events.filter((e) => e.id !== eventId);
        const nextActive =
          s.activeEventId === eventId ? (remaining[0]?.id ?? DEFAULT_EVENT_ID) : s.activeEventId;
        return {
          events: remaining,
          activeEventId: nextActive,
        };
      });
    },

    addGuest: (payload) => {
      const s = get();
      const eid = s.activeEventId;
      const existing = s.guestsByEvent[eid] ?? [];
      const newId = `gst-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      if (existing.some((g) => g.id === newId)) {
        return { ok: false, error: 'Duplicate guest ID generated. Please retry.' };
      }
      const code = `SS-2026-${String(existing.length + 1).padStart(4, '0')}`;
      const guest: Guest = {
        ...payload,
        id: newId,
        eventId: eid,
        invitationCode: code,
        checkedIn: false,
      };
      commit((prev) => ({
        guestsByEvent: {
          ...prev.guestsByEvent,
          [eid]: [guest, ...(prev.guestsByEvent[eid] ?? [])],
        },
      }));
      get().logActivity({
        type: 'guest',
        title: 'Guest Added',
        description: `${guest.fullName} (${guest.familyName}) added with RSVP: ${guest.rsvpStatus}.`,
      });
      return { ok: true, guest };
    },

    updateGuest: (guestId, updates) => {
      commit((s) => {
        const eid = s.activeEventId;
        const guests = (s.guestsByEvent[eid] ?? []).map((g) =>
          g.id === guestId ? { ...g, ...updates } : g,
        );
        // If RSVP moved away from Confirmed, remove active seating assignment
        const nextAssignments = { ...(s.assignmentsByEvent[eid] ?? {}) };
        if (updates.rsvpStatus && updates.rsvpStatus !== 'Confirmed') {
          delete nextAssignments[guestId];
        }
        return {
          guestsByEvent: { ...s.guestsByEvent, [eid]: guests },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
    },

    deleteGuest: (guestId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const nextAssignments = { ...(s.assignmentsByEvent[eid] ?? {}) };
        delete nextAssignments[guestId];
        return {
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: (s.guestsByEvent[eid] ?? []).filter((g) => g.id !== guestId),
          },
          conflictsByEvent: {
            ...s.conflictsByEvent,
            [eid]: (s.conflictsByEvent[eid] ?? []).filter(
              (c) => c.guestAId !== guestId && c.guestBId !== guestId,
            ),
          },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
    },

    bulkDeleteGuests: (guestIds) => {
      const idSet = new Set(guestIds);
      commit((s) => {
        const eid = s.activeEventId;
        const nextAssignments = { ...(s.assignmentsByEvent[eid] ?? {}) };
        for (const id of idSet) delete nextAssignments[id];
        return {
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: (s.guestsByEvent[eid] ?? []).filter((g) => !idSet.has(g.id)),
          },
          conflictsByEvent: {
            ...s.conflictsByEvent,
            [eid]: (s.conflictsByEvent[eid] ?? []).filter(
              (c) => !idSet.has(c.guestAId) && !idSet.has(c.guestBId),
            ),
          },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
    },

    bulkUpdateRsvp: (guestIds, status) => {
      const idSet = new Set(guestIds);
      commit((s) => {
        const eid = s.activeEventId;
        const nextAssignments = { ...(s.assignmentsByEvent[eid] ?? {}) };
        if (status !== 'Confirmed') {
          for (const id of idSet) delete nextAssignments[id];
        }
        return {
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: (s.guestsByEvent[eid] ?? []).map((g) =>
              idSet.has(g.id) ? { ...g, rsvpStatus: status } : g,
            ),
          },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
      get().logActivity({
        type: 'rsvp',
        title: `Bulk RSVP Updated (${guestIds.length})`,
        description: `${guestIds.length} guest(s) updated to ${status}.`,
      });
    },

    importGuestsBulk: (newGuests) => {
      commit((s) => {
        const eid = s.activeEventId;
        const existing = s.guestsByEvent[eid] ?? [];
        const existingIds = new Set(existing.map((g) => g.id));
        const filtered = newGuests.filter((g) => !existingIds.has(g.id));
        const families = [...(s.familiesByEvent[eid] ?? [])];
        const famNames = new Set(families.map((f) => f.name.toLowerCase()));
        for (const g of filtered) {
          if (!famNames.has(g.familyName.toLowerCase())) {
            famNames.add(g.familyName.toLowerCase());
            families.push({
              id: g.familyId,
              eventId: eid,
              name: g.familyName,
              side: g.category === 'Groom Family' ? 'Groom' : g.category === 'Bride Family' ? 'Bride' : 'Mutual',
              prioritizeTogether: true,
              allowAdjacentSplit: true,
            });
          }
        }
        return {
          guestsByEvent: { ...s.guestsByEvent, [eid]: [...filtered, ...existing] },
          familiesByEvent: { ...s.familiesByEvent, [eid]: families },
        };
      });
      get().logActivity({
        type: 'guest',
        title: `CSV Import Completed`,
        description: `Imported ${newGuests.length} validated guest record(s).`,
      });
    },

    addFamily: (payload) => {
      const eid = get().activeEventId;
      const family: FamilyGroup = {
        ...payload,
        id: `fam-${Date.now()}`,
        eventId: eid,
      };
      commit((s) => ({
        familiesByEvent: {
          ...s.familiesByEvent,
          [eid]: [family, ...(s.familiesByEvent[eid] ?? [])],
        },
      }));
      return family;
    },

    updateFamily: (familyId, updates) => {
      commit((s) => {
        const eid = s.activeEventId;
        const families = (s.familiesByEvent[eid] ?? []).map((f) =>
          f.id === familyId ? { ...f, ...updates } : f,
        );
        const guests = updates.name
          ? (s.guestsByEvent[eid] ?? []).map((g) =>
              g.familyId === familyId ? { ...g, familyName: updates.name! } : g,
            )
          : s.guestsByEvent[eid] ?? [];
        return {
          familiesByEvent: { ...s.familiesByEvent, [eid]: families },
          guestsByEvent: { ...s.guestsByEvent, [eid]: guests },
        };
      });
    },

    deleteFamily: (familyId) => {
      commit((s) => {
        const eid = s.activeEventId;
        return {
          familiesByEvent: {
            ...s.familiesByEvent,
            [eid]: (s.familiesByEvent[eid] ?? []).filter((f) => f.id !== familyId),
          },
        };
      });
    },

    moveGuestToFamily: (guestId, targetFamilyId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const fam = (s.familiesByEvent[eid] ?? []).find((f) => f.id === targetFamilyId);
        if (!fam) return {};
        return {
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: (s.guestsByEvent[eid] ?? []).map((g) =>
              g.id === guestId ? { ...g, familyId: fam.id, familyName: fam.name } : g,
            ),
          },
        };
      });
    },

    updateFamilyRsvp: (familyId, status) => {
      commit((s) => {
        const eid = s.activeEventId;
        const affectedIds = (s.guestsByEvent[eid] ?? [])
          .filter((g) => g.familyId === familyId)
          .map((g) => g.id);
        const nextAssignments = { ...(s.assignmentsByEvent[eid] ?? {}) };
        if (status !== 'Confirmed') {
          for (const id of affectedIds) delete nextAssignments[id];
        }
        return {
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: (s.guestsByEvent[eid] ?? []).map((g) =>
              g.familyId === familyId ? { ...g, rsvpStatus: status } : g,
            ),
          },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
    },

    updateVenueTable: (tableId, updates) => {
      commit((s) => {
        const eid = s.activeEventId;
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: {
              ...venue,
              tables: venue.tables.map((t) => (t.id === tableId ? { ...t, ...updates } : t)),
            },
          },
        };
      });
    },

    addVenueTable: (tablePayload) => {
      const eid = get().activeEventId;
      const newTable: VenueTable = {
        ...tablePayload,
        id: `tbl-${Date.now()}`,
        eventId: eid,
      };
      commit((s) => {
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: { ...venue, tables: [...venue.tables, newTable] },
          },
        };
      });
      return newTable;
    },

    deleteVenueTable: (tableId) => {
      const s = get();
      const eid = s.activeEventId;
      const assignments = s.assignmentsByEvent[eid] ?? {};
      const occupied = Object.values(assignments).some((a) => a.tableId === tableId);
      if (occupied) {
        return {
          ok: false,
          error: 'Cannot delete an occupied table. Unassign or move its guests first.',
        };
      }
      commit((prev) => {
        const venue = prev.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...prev.venuesByEvent,
            [eid]: { ...venue, tables: venue.tables.filter((t) => t.id !== tableId) },
          },
        };
      });
      return { ok: true };
    },

    addVenueFeature: (feature) => {
      commit((s) => {
        const eid = s.activeEventId;
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: {
              ...venue,
              features: [...venue.features, { ...feature, id: `feat-${Date.now()}` }],
            },
          },
        };
      });
    },

    updateVenueFeature: (featureId, updates) => {
      commit((s) => {
        const eid = s.activeEventId;
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: {
              ...venue,
              features: venue.features.map((f) => (f.id === featureId ? { ...f, ...updates } : f)),
            },
          },
        };
      });
    },

    deleteVenueFeature: (featureId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: {
              ...venue,
              features: venue.features.filter((f) => f.id !== featureId),
            },
          },
        };
      });
    },

    resetVenueLayout: () => {
      commit((s) => {
        const eid = s.activeEventId;
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: createDefaultVenueLayout(eid),
          },
        };
      });
    },

    addConflict: (guestAId, guestBId, reason) => {
      if (guestAId === guestBId) {
        return { ok: false, error: 'Cannot create a conflict between the same guest.' };
      }
      const eid = get().activeEventId;
      const existing = get().conflictsByEvent[eid] ?? [];
      const duplicate = existing.some(
        (c) =>
          (c.guestAId === guestAId && c.guestBId === guestBId) ||
          (c.guestAId === guestBId && c.guestBId === guestAId),
      );
      if (duplicate) {
        return { ok: false, error: 'A mandatory conflict between these two guests already exists.' };
      }
      const newConflict: ConflictPair = {
        id: `cnf-${Date.now()}`,
        eventId: eid,
        guestAId,
        guestBId,
        reason: reason.trim() || 'Mandatory separation requested by organizer',
        mandatory: true,
        createdAt: new Date().toISOString(),
      };
      commit((s) => ({
        conflictsByEvent: {
          ...s.conflictsByEvent,
          [eid]: [newConflict, ...(s.conflictsByEvent[eid] ?? [])],
        },
        guestsByEvent: {
          ...s.guestsByEvent,
          [eid]: (s.guestsByEvent[eid] ?? []).map((g) => {
            if (g.id === guestAId && !g.avoidGuestIds.includes(guestBId)) {
              return { ...g, avoidGuestIds: [...g.avoidGuestIds, guestBId] };
            }
            if (g.id === guestBId && !g.avoidGuestIds.includes(guestAId)) {
              return { ...g, avoidGuestIds: [...g.avoidGuestIds, guestAId] };
            }
            return g;
          }),
        },
      }));
      return { ok: true };
    },

    deleteConflict: (conflictId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const target = (s.conflictsByEvent[eid] ?? []).find((c) => c.id === conflictId);
        return {
          conflictsByEvent: {
            ...s.conflictsByEvent,
            [eid]: (s.conflictsByEvent[eid] ?? []).filter((c) => c.id !== conflictId),
          },
          guestsByEvent: {
            ...s.guestsByEvent,
            [eid]: target
              ? (s.guestsByEvent[eid] ?? []).map((g) => {
                  if (g.id === target.guestAId) {
                    return { ...g, avoidGuestIds: g.avoidGuestIds.filter((id) => id !== target.guestBId) };
                  }
                  if (g.id === target.guestBId) {
                    return { ...g, avoidGuestIds: g.avoidGuestIds.filter((id) => id !== target.guestAId) };
                  }
                  return g;
                })
              : s.guestsByEvent[eid] ?? [],
          },
        };
      });
    },

    updateWeights: (weights) => {
      commit((s) => ({
        settings: { ...s.settings, weights },
      }));
    },

    assignGuestToTable: (guestId, tableId) => {
      const s = get();
      const eid = s.activeEventId;
      const guests = s.guestsByEvent[eid] ?? [];
      const venue = s.venuesByEvent[eid];
      const conflicts = s.conflictsByEvent[eid] ?? [];
      const current = s.assignmentsByEvent[eid] ?? {};
      if (!venue) return { ok: false, reason: 'Venue layout unavailable.' };

      const guestsById = new Map(guests.map((g) => [g.id, g]));
      const tablesById = new Map(venue.tables.map((t) => [t.id, t]));
      const guest = guestsById.get(guestId);
      const table = tablesById.get(tableId);
      if (!guest || !table) return { ok: false, reason: 'Guest or table not found.' };

      const validity = checkMoveValidity(guest, table, current, guestsById, tablesById, conflicts);
      if (!validity.valid) {
        return { ok: false, reason: validity.reason };
      }

      const usedSeats = new Set(
        Object.values(current)
          .filter((a) => a.tableId === tableId && a.guestId !== guestId)
          .map((a) => a.seatNumber),
      );
      let seatNumber = 1;
      while (usedSeats.has(seatNumber)) seatNumber++;

      const nextAssignments = {
        ...current,
        [guestId]: {
          guestId,
          tableId,
          seatNumber,
          locked: current[guestId]?.locked ?? false,
          explanation: generateGuestExplanation(
            guest,
            table,
            Object.values(current)
              .filter((a) => a.tableId === tableId && a.guestId !== guestId)
              .map((a) => guestsById.get(a.guestId))
              .filter((g): g is Guest => Boolean(g)),
            new Map(),
            current[guestId]?.locked ?? false,
          ),
        },
      };

      commit((prev) => ({
        undoStack: {
          ...prev.undoStack,
          [eid]: [...(prev.undoStack[eid] ?? []), current].slice(-25),
        },
        redoStack: { ...prev.redoStack, [eid]: [] },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [eid]: nextAssignments },
      }));

      return { ok: true };
    },

    swapGuests: (guestAId, guestBId) => {
      const s = get();
      const eid = s.activeEventId;
      const guests = s.guestsByEvent[eid] ?? [];
      const venue = s.venuesByEvent[eid];
      const conflicts = s.conflictsByEvent[eid] ?? [];
      const current = s.assignmentsByEvent[eid] ?? {};
      if (!venue) return { ok: false, reason: 'Venue unavailable.' };

      const aAssign = current[guestAId];
      const bAssign = current[guestBId];
      if (!aAssign || !bAssign) {
        return { ok: false, reason: 'Both guests must be seated to swap.' };
      }
      if (aAssign.locked || bAssign.locked) {
        return { ok: false, reason: 'Locked seats cannot be swapped.' };
      }

      const guestsById = new Map(guests.map((g) => [g.id, g]));
      const tablesById = new Map(venue.tables.map((t) => [t.id, t]));
      const gA = guestsById.get(guestAId);
      const gB = guestsById.get(guestBId);
      const tA = tablesById.get(aAssign.tableId);
      const tB = tablesById.get(bAssign.tableId);
      if (!gA || !gB || !tA || !tB) return { ok: false, reason: 'Invalid swap reference.' };

      const checkA = checkMoveValidity(gA, tB, current, guestsById, tablesById, conflicts, guestBId);
      if (!checkA.valid) return { ok: false, reason: checkA.reason };
      const checkB = checkMoveValidity(gB, tA, current, guestsById, tablesById, conflicts, guestAId);
      if (!checkB.valid) return { ok: false, reason: checkB.reason };

      const nextAssignments = {
        ...current,
        [guestAId]: {
          ...aAssign,
          tableId: tB.id,
          seatNumber: bAssign.seatNumber,
          explanation: `Swapped to ${tB.name}.`,
        },
        [guestBId]: {
          ...bAssign,
          tableId: tA.id,
          seatNumber: aAssign.seatNumber,
          explanation: `Swapped to ${tA.name}.`,
        },
      };

      commit((prev) => ({
        undoStack: {
          ...prev.undoStack,
          [eid]: [...(prev.undoStack[eid] ?? []), current].slice(-25),
        },
        redoStack: { ...prev.redoStack, [eid]: [] },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [eid]: nextAssignments },
      }));

      return { ok: true };
    },

    unassignGuest: (guestId) => {
      const s = get();
      const eid = s.activeEventId;
      const current = s.assignmentsByEvent[eid] ?? {};
      if (!current[guestId]) return;
      const next = { ...current };
      delete next[guestId];
      commit((prev) => ({
        undoStack: {
          ...prev.undoStack,
          [eid]: [...(prev.undoStack[eid] ?? []), current].slice(-25),
        },
        redoStack: { ...prev.redoStack, [eid]: [] },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [eid]: next },
      }));
    },

    toggleGuestLock: (guestId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const current = s.assignmentsByEvent[eid] ?? {};
        const target = current[guestId];
        if (!target) return {};
        return {
          assignmentsByEvent: {
            ...s.assignmentsByEvent,
            [eid]: {
              ...current,
              [guestId]: { ...target, locked: !target.locked },
            },
          },
        };
      });
    },

    toggleTableLock: (tableId) => {
      commit((s) => {
        const eid = s.activeEventId;
        const venue = s.venuesByEvent[eid];
        if (!venue) return {};
        const targetTable = venue.tables.find((t) => t.id === tableId);
        if (!targetTable) return {};
        const nextLocked = !targetTable.locked;
        const current = s.assignmentsByEvent[eid] ?? {};
        const nextAssignments = { ...current };
        for (const [gid, a] of Object.entries(nextAssignments)) {
          if (a.tableId === tableId) {
            nextAssignments[gid] = { ...a, locked: nextLocked };
          }
        }
        return {
          venuesByEvent: {
            ...s.venuesByEvent,
            [eid]: {
              ...venue,
              tables: venue.tables.map((t) => (t.id === tableId ? { ...t, locked: nextLocked } : t)),
            },
          },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextAssignments },
        };
      });
    },

    undoSeating: () => {
      commit((s) => {
        const eid = s.activeEventId;
        const stack = s.undoStack[eid] ?? [];
        if (stack.length === 0) return {};
        const previous = stack[stack.length - 1];
        const current = s.assignmentsByEvent[eid] ?? {};
        return {
          undoStack: { ...s.undoStack, [eid]: stack.slice(0, -1) },
          redoStack: { ...s.redoStack, [eid]: [...(s.redoStack[eid] ?? []), current] },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: previous },
        };
      });
    },

    redoSeating: () => {
      commit((s) => {
        const eid = s.activeEventId;
        const stack = s.redoStack[eid] ?? [];
        if (stack.length === 0) return {};
        const nextState = stack[stack.length - 1];
        const current = s.assignmentsByEvent[eid] ?? {};
        return {
          redoStack: { ...s.redoStack, [eid]: stack.slice(0, -1) },
          undoStack: { ...s.undoStack, [eid]: [...(s.undoStack[eid] ?? []), current] },
          assignmentsByEvent: { ...s.assignmentsByEvent, [eid]: nextState },
        };
      });
    },

    runOptimization: (trigger = 'manual', preserveExisting = false) => {
      const s = get();
      const eid = s.activeEventId;
      const guests = s.guestsByEvent[eid] ?? [];
      const families = s.familiesByEvent[eid] ?? [];
      const venue = s.venuesByEvent[eid] ?? createDefaultVenueLayout(eid);
      const conflicts = s.conflictsByEvent[eid] ?? [];
      const previousAssignments = s.assignmentsByEvent[eid] ?? {};

      const result = runSeatingOptimization({
        eventId: eid,
        guests,
        families,
        venue,
        conflicts,
        previousAssignments,
        weights: s.settings.weights,
        trigger,
        preserveExistingWhenValid: preserveExisting,
      });

      commit((prev) => ({
        undoStack: {
          ...prev.undoStack,
          [eid]: [...(prev.undoStack[eid] ?? []), previousAssignments].slice(-25),
        },
        redoStack: { ...prev.redoStack, [eid]: [] },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [eid]: result.assignments },
        optimizationHistoryByEvent: {
          ...prev.optimizationHistoryByEvent,
          [eid]: [result, ...(prev.optimizationHistoryByEvent[eid] ?? [])].slice(0, 20),
        },
      }));

      get().logActivity({
        type: 'optimization',
        title: `Seating Plan ${result.status}`,
        description: `Seated ${result.breakdown.assignedCount} guest(s) in ${result.durationMs}ms (Preference Score: ${result.breakdown.overallScore}%).`,
      });

      return result;
    },

    simulateLastMinuteRsvp: () => {
      const s = get();
      const eid = s.activeEventId;
      const guests = s.guestsByEvent[eid] ?? [];
      const pendingGuests = guests.filter((g) => g.rsvpStatus === 'Pending');
      if (pendingGuests.length === 0) return null;

      // Prefer the pending family (Deshmukh Family = 6 members)
      const targetFamilyId = pendingGuests[0].familyId;
      const targetPending = pendingGuests.filter((g) => g.familyId === targetFamilyId);
      const targetIds = new Set(targetPending.map((g) => g.id));

      const updatedGuests = guests.map((g) =>
        targetIds.has(g.id) ? { ...g, rsvpStatus: 'Confirmed' as const } : g,
      );

      // Update guest RSVPs immediately so dashboard stats reflect confirmations
      commit((prev) => ({
        guestsByEvent: { ...prev.guestsByEvent, [eid]: updatedGuests },
      }));

      const venue = s.venuesByEvent[eid] ?? createDefaultVenueLayout(eid);
      const families = s.familiesByEvent[eid] ?? [];
      const conflicts = s.conflictsByEvent[eid] ?? [];
      const currentAssignments = s.assignmentsByEvent[eid] ?? {};

      const proposal = createReoptimizationProposal(
        {
          eventId: eid,
          guests: updatedGuests,
          families,
          venue,
          conflicts,
          previousAssignments: currentAssignments,
          weights: s.settings.weights,
        },
        `Confirmed ${targetPending.length} pending guest(s) from ${targetPending[0].familyName}. Review minimal-disruption seating proposal below.`,
        targetPending.map((g) => g.id),
      );

      commit(() => ({ pendingProposal: proposal }));
      get().logActivity({
        type: 'rsvp',
        title: `Last-Minute RSVP Confirmed (${targetPending.length})`,
        description: `${targetPending[0].familyName} confirmed. Reoptimization proposal ready for review.`,
      });

      return proposal;
    },

    acceptProposal: () => {
      const s = get();
      const proposal = s.pendingProposal;
      if (!proposal) return;
      const eid = proposal.eventId;
      const prevAssignments = s.assignmentsByEvent[eid] ?? {};
      commit((prev) => ({
        pendingProposal: null,
        undoStack: {
          ...prev.undoStack,
          [eid]: [...(prev.undoStack[eid] ?? []), prevAssignments].slice(-25),
        },
        redoStack: { ...prev.redoStack, [eid]: [] },
        assignmentsByEvent: {
          ...prev.assignmentsByEvent,
          [eid]: proposal.proposedRun.assignments,
        },
        optimizationHistoryByEvent: {
          ...prev.optimizationHistoryByEvent,
          [eid]: [proposal.proposedRun, ...(prev.optimizationHistoryByEvent[eid] ?? [])].slice(0, 20),
        },
      }));
      get().logActivity({
        type: 'optimization',
        title: 'Reoptimization Proposal Applied',
        description: `Seated ${proposal.newlySeatedGuests.length} newly confirmed guest(s); ${proposal.movedGuests.length} existing guest(s) relocated.`,
      });
    },

    rejectProposal: () => {
      commit(() => ({ pendingProposal: null }));
    },

    loadScenario: (scenario) => {
      const data = buildScenarioDataset(scenario);
      const eid = DEFAULT_EVENT_ID;
      const s = get();
      const result = runSeatingOptimization({
        eventId: eid,
        guests: data.guests,
        families: data.families,
        venue: data.venue,
        conflicts: data.conflicts,
        previousAssignments: data.initialAssignments,
        weights: s.settings.weights,
        trigger: 'scenario',
      });

      commit((prev) => ({
        activeEventId: eid,
        activeScenario: scenario,
        pendingProposal: null,
        guestsByEvent: { ...prev.guestsByEvent, [eid]: data.guests },
        familiesByEvent: { ...prev.familiesByEvent, [eid]: data.families },
        venuesByEvent: { ...prev.venuesByEvent, [eid]: data.venue },
        conflictsByEvent: { ...prev.conflictsByEvent, [eid]: data.conflicts },
        assignmentsByEvent: { ...prev.assignmentsByEvent, [eid]: result.assignments },
        optimizationHistoryByEvent: {
          ...prev.optimizationHistoryByEvent,
          [eid]: [result, ...(prev.optimizationHistoryByEvent[eid] ?? [])].slice(0, 20),
        },
        undoStack: { ...prev.undoStack, [eid]: [] },
        redoStack: { ...prev.redoStack, [eid]: [] },
      }));

      get().logActivity({
        type: 'optimization',
        title: `Loaded Scenario: ${data.title}`,
        description: data.description,
      });
    },

    toggleCheckIn: (guestId) => {
      const s = get();
      const eid = s.activeEventId;
      const target = (s.guestsByEvent[eid] ?? []).find((g) => g.id === guestId);
      if (!target) return;
      const nextCheckedIn = !target.checkedIn;
      commit((prev) => ({
        guestsByEvent: {
          ...prev.guestsByEvent,
          [eid]: (prev.guestsByEvent[eid] ?? []).map((g) =>
            g.id === guestId
              ? {
                  ...g,
                  checkedIn: nextCheckedIn,
                  checkedInAt: nextCheckedIn ? new Date().toISOString() : undefined,
                }
              : g,
          ),
        },
      }));
      if (nextCheckedIn) {
        get().logActivity({
          type: 'checkin',
          title: 'Guest Checked In',
          description: `${target.fullName} checked in at the reception desk.`,
        });
      }
    },

    updateSettings: (updates) => {
      commit((s) => ({
        settings: { ...s.settings, ...updates },
      }));
    },

    resetDemoData: () => {
      const fresh = buildFreshSeedState();
      saveState(fresh);
      set({
        ...fresh,
        undoStack: {},
        redoStack: {},
        pendingProposal: null,
      });
    },
  };
});

// Zustand snapshots must retain their identity while event data is missing.
export const EMPTY_LIST: never[] = [];
export const EMPTY_ASSIGNMENTS: Record<string, never> = {};
Object.freeze(EMPTY_LIST);
Object.freeze(EMPTY_ASSIGNMENTS);

export function useCurrentEventBreakdown() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const conflicts = useWeddingStore((s) => s.conflictsByEvent[activeEventId] ?? EMPTY_LIST);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const weights = useWeddingStore((s) => s.settings.weights);
  const history = useWeddingStore((s) => s.optimizationHistoryByEvent[activeEventId] ?? EMPTY_LIST);

  if (!venue) {
    return null;
  }

  return computeOptimizationBreakdown(
    guests,
    families,
    venue,
    assignments,
    history[1]?.assignments ?? {},
    conflicts,
    weights,
  );
}
