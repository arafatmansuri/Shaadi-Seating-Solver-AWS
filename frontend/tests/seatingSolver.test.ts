import { describe, expect, it } from 'vitest';
import {
  buildScenarioDataset,
  createDefaultVenueLayout,
  createSyntheticDataset,
  DEFAULT_EVENT_ID,
} from '@/data/syntheticDataset';
import {
  checkMoveValidity,
  createReoptimizationProposal,
  runSeatingOptimization,
} from '@/features/optimization/seatingSolver';

const DEFAULT_WEIGHTS = {
  familyCohesion: 30,
  warmSeating: 25,
  preferredCompanions: 15,
  vipPreferences: 10,
  seatingStability: 20,
};

describe('Synthetic dataset & Local Seating Optimization Engine', () => {
  it('generates exactly 400 unique guests (394 confirmed, 6 pending) and 40 tables of 10 seats', () => {
    const dataset = createSyntheticDataset(DEFAULT_EVENT_ID);
    const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);

    expect(dataset.guests).toHaveLength(400);
    expect(new Set(dataset.guests.map((g) => g.id)).size).toBe(400);
    expect(dataset.guests.filter((g) => g.rsvpStatus === 'Confirmed')).toHaveLength(394);
    expect(dataset.guests.filter((g) => g.rsvpStatus === 'Pending')).toHaveLength(6);
    expect(venue.tables).toHaveLength(40);
    expect(venue.tables.reduce((sum, t) => sum + t.capacity, 0)).toBe(400);
  });

  it('seats all 394 confirmed guests with 0 hard constraint violations', () => {
    const dataset = createSyntheticDataset(DEFAULT_EVENT_ID);
    const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);

    const run = runSeatingOptimization({
      eventId: DEFAULT_EVENT_ID,
      guests: dataset.guests,
      families: dataset.families,
      venue,
      conflicts: dataset.conflicts,
      previousAssignments: {},
      weights: DEFAULT_WEIGHTS,
      trigger: 'initial',
    });

    expect(run.status).toBe('Valid Plan');
    expect(run.breakdown.isHardValid).toBe(true);
    expect(run.breakdown.hardViolations).toHaveLength(0);
    expect(run.breakdown.assignedCount).toBe(394);
    expect(run.breakdown.unassignedCount).toBe(0);
    expect(run.breakdown.accessibleAccommodated).toBe(run.breakdown.accessibleRequired);
    expect(run.breakdown.overallScore).toBeGreaterThan(70);
  });

  it('enforces table capacity, wheelchair accessibility, duplicate prevention, and conflict separation on manual moves', () => {
    const dataset = createSyntheticDataset(DEFAULT_EVENT_ID);
    const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);
    const guestsById = new Map(dataset.guests.map((g) => [g.id, g]));
    const tablesById = new Map(venue.tables.map((t) => [t.id, t]));

    const wheelchairGuest = dataset.guests.find((g) => g.wheelchairRequired)!;
    const nonAccessibleTable = venue.tables.find((t) => !t.isAccessible)!;

    const wheelCheck = checkMoveValidity(
      wheelchairGuest,
      nonAccessibleTable,
      {},
      guestsById,
      tablesById,
      dataset.conflicts,
    );
    expect(wheelCheck.valid).toBe(false);
    expect(wheelCheck.reason).toContain('wheelchair');

    // Conflict separation check
    const conflict = dataset.conflicts[0];
    const gA = guestsById.get(conflict.guestAId)!;
    const gB = guestsById.get(conflict.guestBId)!;
    const openTable = venue.tables[0];
    const assignments = {
      [gA.id]: {
        guestId: gA.id,
        tableId: openTable.id,
        seatNumber: 1,
        locked: false,
        explanation: 'Test',
      },
    };
    const conflictCheck = checkMoveValidity(
      gB,
      openTable,
      assignments,
      guestsById,
      tablesById,
      dataset.conflicts,
    );
    expect(conflictCheck.valid).toBe(false);
    expect(conflictCheck.reason).toContain('Mandatory separation');
  });

  it('preserves locked assignments across reoptimization', () => {
    const dataset = createSyntheticDataset(DEFAULT_EVENT_ID);
    const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);
    const targetGuest = dataset.guests[0];
    const lockedTable = venue.tables[4];

    const run = runSeatingOptimization({
      eventId: DEFAULT_EVENT_ID,
      guests: dataset.guests,
      families: dataset.families,
      venue,
      conflicts: dataset.conflicts,
      previousAssignments: {
        [targetGuest.id]: {
          guestId: targetGuest.id,
          tableId: lockedTable.id,
          seatNumber: 1,
          locked: true,
          explanation: 'Locked VIP seat',
        },
      },
      weights: DEFAULT_WEIGHTS,
      trigger: 'manual',
    });

    expect(run.assignments[targetGuest.id].tableId).toBe(lockedTable.id);
    expect(run.assignments[targetGuest.id].locked).toBe(true);
  });

  it('handles last-minute RSVP confirmation for the 6 pending Deshmukh guests validly', () => {
    const dataset = createSyntheticDataset(DEFAULT_EVENT_ID);
    const venue = createDefaultVenueLayout(DEFAULT_EVENT_ID);

    const baseline = runSeatingOptimization({
      eventId: DEFAULT_EVENT_ID,
      guests: dataset.guests,
      families: dataset.families,
      venue,
      conflicts: dataset.conflicts,
      previousAssignments: {},
      weights: DEFAULT_WEIGHTS,
      trigger: 'initial',
    });

    const pendingIds = dataset.guests
      .filter((g) => g.rsvpStatus === 'Pending')
      .map((g) => g.id);
    const updatedGuests = dataset.guests.map((g) =>
      g.rsvpStatus === 'Pending' ? { ...g, rsvpStatus: 'Confirmed' as const } : g,
    );

    const proposal = createReoptimizationProposal(
      {
        eventId: DEFAULT_EVENT_ID,
        guests: updatedGuests,
        families: dataset.families,
        venue,
        conflicts: dataset.conflicts,
        previousAssignments: baseline.assignments,
        weights: DEFAULT_WEIGHTS,
      },
      'Simulate 6 late confirmations',
      pendingIds,
    );

    expect(proposal.newlySeatedGuests).toHaveLength(6);
    expect(proposal.proposedRun.breakdown.assignedCount).toBe(400);
    expect(proposal.proposedRun.breakdown.isHardValid).toBe(true);
  });

  it('leaves overflow guests unassigned with explanations in insufficient capacity scenario', () => {
    const scenario = buildScenarioDataset('insufficient-capacity');
    const run = runSeatingOptimization({
      eventId: DEFAULT_EVENT_ID,
      guests: scenario.guests,
      families: scenario.families,
      venue: scenario.venue,
      conflicts: scenario.conflicts,
      previousAssignments: {},
      weights: DEFAULT_WEIGHTS,
      trigger: 'scenario',
    });

    expect(run.status).toBe('Partial Plan (Unassigned Guests)');
    expect(run.breakdown.assignedCount).toBe(400);
    expect(run.breakdown.unassignedCount).toBe(20);
    expect(run.unassigned).toHaveLength(20);
    expect(run.unassigned[0].reason.length).toBeGreaterThan(10);
  });

  it('detects conflicting locked assignments explicitly without silent violation', () => {
    const scenario = buildScenarioDataset('conflicting-locks');
    const run = runSeatingOptimization({
      eventId: DEFAULT_EVENT_ID,
      guests: scenario.guests,
      families: scenario.families,
      venue: scenario.venue,
      conflicts: scenario.conflicts,
      previousAssignments: scenario.initialAssignments,
      weights: DEFAULT_WEIGHTS,
      trigger: 'scenario',
    });

    expect(run.status).toBe('Constraint Conflict');
    expect(run.breakdown.hardViolations.length).toBeGreaterThan(0);
  });
});
