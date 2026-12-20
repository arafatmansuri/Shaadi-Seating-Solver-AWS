import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOLVER_WEIGHTS,
  runSeatingOptimization,
  validateSeatingPlan,
  type SolverGuest,
  type SolverTable,
} from '../src/services/seating-solver.js';

function makeTable(overrides: Partial<SolverTable> & { id: string; tableNumber: number }): SolverTable {
  return {
    name: `Table ${overrides.tableNumber}`,
    capacity: 10,
    zone: 'NEUTRAL',
    isWarm: false,
    isAccessible: false,
    accessibleSeatCapacity: 0,
    isColdDraught: false,
    isVipPreferred: false,
    locked: false,
    x: overrides.tableNumber * 120,
    y: 200,
    ...overrides,
  };
}

function makeGuest(overrides: Partial<SolverGuest> & { id: string; fullName: string }): SolverGuest {
  return {
    familyId: 'fam-1',
    familyName: 'Shah Family',
    rsvpStatus: 'CONFIRMED',
    wheelchairRequired: false,
    warmSeatingPreferred: false,
    isVip: false,
    preferredCompanions: [],
    avoidGuestIds: [],
    ...overrides,
  };
}

describe('backend seating solver', () => {
  it('assigns confirmed guests respecting capacity, wheelchair access, and separation rules', () => {
    const tables = [
      makeTable({ id: 't-1', tableNumber: 1, capacity: 2, isAccessible: true, accessibleSeatCapacity: 2, zone: 'WARM', isWarm: true }),
      makeTable({ id: 't-2', tableNumber: 2, capacity: 2 }),
    ];
    const guests = [
      makeGuest({ id: 'g-1', fullName: 'A', wheelchairRequired: true }),
      makeGuest({ id: 'g-2', fullName: 'B' }),
      makeGuest({ id: 'g-3', fullName: 'C' }),
      makeGuest({ id: 'g-4', fullName: 'Pending Guest', rsvpStatus: 'PENDING' }),
    ];

    const result = runSeatingOptimization({
      eventId: 'evt-1',
      guests,
      families: [{ id: 'fam-1', name: 'Shah Family', prioritizeTogether: true, allowAdjacentSplit: true }],
      tables,
      conflicts: [{ guestAId: 'g-1', guestBId: 'g-2', constraintType: 'SEPARATE' }],
      previousAssignments: {},
      weights: DEFAULT_SOLVER_WEIGHTS,
      trigger: 'INITIAL',
    });

    expect(result.status).toBe('COMPLETED');
    expect(result.breakdown.hardViolations).toHaveLength(0);
    expect(result.assignments['g-4']).toBeUndefined();
    expect(result.assignments['g-1']?.tableId).toBe('t-1');
    expect(result.assignments['g-2']?.tableId).not.toBe('t-1');
  });

  it('detects hard violations on locked conflicting assignments', () => {
    const tables = [makeTable({ id: 't-1', tableNumber: 1, capacity: 4 })];
    const guests = [
      makeGuest({ id: 'g-1', fullName: 'A' }),
      makeGuest({ id: 'g-2', fullName: 'B' }),
    ];
    const violations = validateSeatingPlan(
      guests,
      tables,
      {
        'g-1': { guestId: 'g-1', tableId: 't-1', seatNumber: 1, locked: true, explanation: '' },
        'g-2': { guestId: 'g-2', tableId: 't-1', seatNumber: 2, locked: true, explanation: '' },
      },
      [{ guestAId: 'g-1', guestBId: 'g-2', constraintType: 'SEPARATE' }],
    );

    expect(violations).toHaveLength(1);
    expect(violations[0]?.type).toBe('mandatory_separation');
  });

  it('preserves valid seats during RSVP reoptimization', () => {
    const tables = [
      makeTable({ id: 't-1', tableNumber: 1, capacity: 2 }),
      makeTable({ id: 't-2', tableNumber: 2, capacity: 2 }),
    ];
    const guests = [
      makeGuest({ id: 'g-1', fullName: 'Existing 1', familyId: 'fam-1' }),
      makeGuest({ id: 'g-2', fullName: 'Existing 2', familyId: 'fam-2', familyName: 'Patel' }),
      makeGuest({ id: 'g-3', fullName: 'New RSVP', familyId: 'fam-1' }),
    ];

    const result = runSeatingOptimization({
      eventId: 'evt-1',
      guests,
      families: [],
      tables,
      conflicts: [],
      previousAssignments: {
        'g-1': { guestId: 'g-1', tableId: 't-1', seatNumber: 1, locked: false, explanation: '' },
        'g-2': { guestId: 'g-2', tableId: 't-2', seatNumber: 1, locked: false, explanation: '' },
      },
      weights: DEFAULT_SOLVER_WEIGHTS,
      trigger: 'REOPTIMIZATION',
      preserveExistingWhenValid: true,
    });

    expect(result.assignments['g-1']?.tableId).toBe('t-1');
    expect(result.assignments['g-2']?.tableId).toBe('t-2');
    expect(result.assignments['g-3']?.tableId).toBeDefined();
    expect(result.breakdown.movedCount).toBe(0);
  });
});
