import { performance } from 'node:perf_hooks';

export interface SolverGuest {
  id: string;
  fullName: string;
  familyId: string;
  familyName: string;
  rsvpStatus: 'CONFIRMED' | 'PENDING' | 'DECLINED';
  wheelchairRequired: boolean;
  warmSeatingPreferred: boolean;
  isVip: boolean;
  preferredCompanions: string[];
  avoidGuestIds: string[];
}

export interface SolverFamily {
  id: string;
  name: string;
  prioritizeTogether: boolean;
  allowAdjacentSplit: boolean;
}

export interface SolverTable {
  id: string;
  name: string;
  tableNumber: number;
  capacity: number;
  zone: 'WARM' | 'NEUTRAL' | 'COLD';
  isWarm: boolean;
  isAccessible: boolean;
  accessibleSeatCapacity: number;
  isColdDraught: boolean;
  isVipPreferred: boolean;
  locked: boolean;
  x: number;
  y: number;
}

export interface SolverConflictPair {
  guestAId: string;
  guestBId: string;
  constraintType: 'SEPARATE' | 'TOGETHER';
}

export interface SolverWeights {
  familyCohesion: number;
  warmSeating: number;
  preferredCompanions: number;
  vipPreferences: number;
  seatingStability: number;
}

export const DEFAULT_SOLVER_WEIGHTS: SolverWeights = {
  familyCohesion: 30,
  warmSeating: 25,
  preferredCompanions: 15,
  vipPreferences: 10,
  seatingStability: 20,
};

export interface SolverAssignment {
  guestId: string;
  tableId: string;
  seatNumber: number;
  locked: boolean;
  explanation: string;
}

export interface ConstraintViolation {
  type:
    | 'max_capacity'
    | 'one_seat_per_guest'
    | 'confirmed_only'
    | 'wheelchair_access'
    | 'mandatory_separation'
    | 'locked_assignment';
  severity: 'error';
  message: string;
  guestIds: string[];
  tableId?: string;
}

export interface PreferenceSatisfaction {
  category:
    | 'family_together'
    | 'elderly_warm_seating'
    | 'preferred_companions'
    | 'vip_location'
    | 'seating_stability';
  label: string;
  satisfied: number;
  total: number;
  percentage: number | null;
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

export interface SolverChangedAssignment {
  guestId: string;
  guestName: string;
  fromTableId: string | null;
  fromTableName: string | null;
  toTableId: string | null;
  toTableName: string | null;
}

export interface SolverInput {
  eventId: string;
  guests: SolverGuest[];
  families: SolverFamily[];
  tables: SolverTable[];
  conflicts: SolverConflictPair[];
  previousAssignments: Record<string, SolverAssignment>;
  weights: SolverWeights;
  trigger: 'INITIAL' | 'REOPTIMIZATION';
  preserveExistingWhenValid?: boolean;
}

export interface SolverResult {
  eventId: string;
  timestamp: string;
  trigger: 'INITIAL' | 'REOPTIMIZATION';
  status: 'COMPLETED' | 'INFEASIBLE';
  planStatusLabel: 'Valid Plan' | 'Partial Plan (Unassigned Guests)' | 'Constraint Conflict';
  durationMs: number;
  breakdown: OptimizationBreakdown;
  assignments: Record<string, SolverAssignment>;
  unassigned: UnassignedReason[];
  changedAssignments: SolverChangedAssignment[];
  warnings: string[];
}

function buildConflictMap(
  guests: SolverGuest[],
  conflicts: SolverConflictPair[],
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const g of guests) {
    map.set(g.id, new Set(g.avoidGuestIds));
  }
  for (const c of conflicts) {
    if (c.constraintType !== 'SEPARATE') continue;
    let setA = map.get(c.guestAId);
    if (!setA) {
      setA = new Set<string>();
      map.set(c.guestAId, setA);
    }
    let setB = map.get(c.guestBId);
    if (!setB) {
      setB = new Set<string>();
      map.set(c.guestBId, setB);
    }
    setA.add(c.guestBId);
    setB.add(c.guestAId);
  }
  return map;
}

function buildTogetherMap(
  guests: SolverGuest[],
  conflicts: SolverConflictPair[],
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const g of guests) {
    map.set(g.id, new Set(g.preferredCompanions));
  }
  for (const c of conflicts) {
    if (c.constraintType !== 'TOGETHER') continue;
    let setA = map.get(c.guestAId);
    if (!setA) {
      setA = new Set<string>();
      map.set(c.guestAId, setA);
    }
    let setB = map.get(c.guestBId);
    if (!setB) {
      setB = new Set<string>();
      map.set(c.guestBId, setB);
    }
    setA.add(c.guestBId);
    setB.add(c.guestAId);
  }
  return map;
}

function tableDistance(a: SolverTable, b: SolverTable): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function generateGuestExplanation(
  guest: SolverGuest,
  table: SolverTable,
  tableGuests: SolverGuest[],
  conflictMap: Map<string, Set<string>>,
  wasLocked: boolean,
): string {
  const reasons: string[] = [];

  if (wasLocked) {
    reasons.push(`Locked seat preserved at ${table.name}`);
  }
  if (guest.wheelchairRequired && table.isAccessible) {
    reasons.push(`Assigned to ${table.name} because it supports wheelchair access`);
  }
  if (guest.warmSeatingPreferred && table.isWarm) {
    reasons.push(`Assigned to ${table.name} because it is in a warm zone`);
  }
  const familyMates = tableGuests.filter(
    (g) => g.id !== guest.id && guest.familyId && g.familyId === guest.familyId,
  );
  if (familyMates.length > 0) {
    reasons.push(`Seated at ${table.name} with ${familyMates.length} ${guest.familyName} member(s)`);
  }
  if (guest.isVip && table.isVipPreferred) {
    reasons.push('Located in VIP-preferred bay near stage');
  }
  const avoids = conflictMap.get(guest.id);
  if (avoids && avoids.size > 0) {
    reasons.push('Verified separation from mandatory conflict guest(s)');
  }

  if (reasons.length === 0) {
    reasons.push(
      `Assigned to ${table.name} (${table.zone.toLowerCase()} zone) based on available capacity and balanced occupancy`,
    );
  }

  return `${reasons.join('. ')}.`;
}

export function checkMoveValidity(
  guest: SolverGuest,
  targetTable: SolverTable,
  assignments: Record<string, SolverAssignment>,
  guestsById: Map<string, SolverGuest>,
  tablesById: Map<string, SolverTable>,
  conflicts: SolverConflictPair[],
  ignoreGuestId?: string,
): { valid: boolean; reason?: string } {
  if (guest.rsvpStatus !== 'CONFIRMED') {
    return {
      valid: false,
      reason: `${guest.fullName} has RSVP status "${guest.rsvpStatus}". Only confirmed guests can hold active seats.`,
    };
  }

  const currentAssignment = assignments[guest.id];
  if (currentAssignment?.locked && currentAssignment.tableId !== targetTable.id) {
    const currentName = tablesById.get(currentAssignment.tableId)?.name ?? 'current table';
    return {
      valid: false,
      reason: `${guest.fullName}'s seat at ${currentName} is locked.`,
    };
  }

  if (targetTable.locked) {
    return {
      valid: false,
      reason: `${targetTable.name} is locked and cannot accept new assignments.`,
    };
  }

  if (guest.wheelchairRequired && !targetTable.isAccessible) {
    return {
      valid: false,
      reason: `${guest.fullName} requires wheelchair accessibility, and ${targetTable.name} is not accessible.`,
    };
  }

  const occupants = Object.values(assignments)
    .filter(
      (a) => a.tableId === targetTable.id && a.guestId !== guest.id && a.guestId !== ignoreGuestId,
    )
    .map((a) => guestsById.get(a.guestId))
    .filter((g): g is SolverGuest => Boolean(g));

  if (occupants.length >= targetTable.capacity) {
    return {
      valid: false,
      reason: `${targetTable.name} is at full capacity (${targetTable.capacity}/${targetTable.capacity}).`,
    };
  }

  const conflictMap = buildConflictMap(Array.from(guestsById.values()), conflicts);
  const avoidSet = conflictMap.get(guest.id) ?? new Set<string>();
  const conflictingOccupant = occupants.find(
    (occ) => avoidSet.has(occ.id) || (conflictMap.get(occ.id)?.has(guest.id) ?? false),
  );
  if (conflictingOccupant) {
    return {
      valid: false,
      reason: `Mandatory separation violation: ${guest.fullName} cannot sit with ${conflictingOccupant.fullName} at ${targetTable.name}.`,
    };
  }

  return { valid: true };
}

export function validateSeatingPlan(
  guests: SolverGuest[],
  tables: SolverTable[],
  assignments: Record<string, SolverAssignment>,
  conflicts: SolverConflictPair[],
): ConstraintViolation[] {
  const violations: ConstraintViolation[] = [];
  const guestsById = new Map(guests.map((g) => [g.id, g]));
  const tablesById = new Map(tables.map((t) => [t.id, t]));
  const conflictMap = buildConflictMap(guests, conflicts);

  const tableOccupants = new Map<string, SolverGuest[]>();
  for (const t of tables) {
    tableOccupants.set(t.id, []);
  }

  for (const assignment of Object.values(assignments)) {
    const guest = guestsById.get(assignment.guestId);
    const table = tablesById.get(assignment.tableId);
    if (!guest || !table) continue;

    if (guest.rsvpStatus !== 'CONFIRMED') {
      violations.push({
        type: 'confirmed_only',
        severity: 'error',
        message: `${guest.fullName} is ${guest.rsvpStatus} but holds a seat at ${table.name}.`,
        guestIds: [guest.id],
        tableId: table.id,
      });
    }

    if (guest.wheelchairRequired && !table.isAccessible) {
      violations.push({
        type: 'wheelchair_access',
        severity: 'error',
        message: `${guest.fullName} requires wheelchair access, which ${table.name} does not support.`,
        guestIds: [guest.id],
        tableId: table.id,
      });
    }

    tableOccupants.get(table.id)?.push(guest);
  }

  for (const table of tables) {
    const occupants = tableOccupants.get(table.id) ?? [];
    if (occupants.length > table.capacity) {
      violations.push({
        type: 'max_capacity',
        severity: 'error',
        message: `${table.name} exceeds capacity (${occupants.length}/${table.capacity}).`,
        guestIds: occupants.map((g) => g.id),
        tableId: table.id,
      });
    }

    for (let i = 0; i < occupants.length; i += 1) {
      const a = occupants[i];
      if (!a) continue;
      for (let j = i + 1; j < occupants.length; j += 1) {
        const b = occupants[j];
        if (!b) continue;
        if (conflictMap.get(a.id)?.has(b.id) || conflictMap.get(b.id)?.has(a.id)) {
          violations.push({
            type: 'mandatory_separation',
            severity: 'error',
            message: `Mandatory separation violated at ${table.name}: ${a.fullName} and ${b.fullName} are seated together.`,
            guestIds: [a.id, b.id],
            tableId: table.id,
          });
        }
      }
    }
  }

  return violations;
}

export function computeOptimizationBreakdown(
  guests: SolverGuest[],
  families: SolverFamily[],
  tables: SolverTable[],
  assignments: Record<string, SolverAssignment>,
  previousAssignments: Record<string, SolverAssignment>,
  conflicts: SolverConflictPair[],
  weights: SolverWeights,
): OptimizationBreakdown {
  const confirmedGuests = guests.filter((g) => g.rsvpStatus === 'CONFIRMED');
  const tablesById = new Map(tables.map((t) => [t.id, t]));
  const hardViolations = validateSeatingPlan(guests, tables, assignments, conflicts);
  const togetherMap = buildTogetherMap(confirmedGuests, conflicts);

  const assignedConfirmed = confirmedGuests.filter((g) => Boolean(assignments[g.id]));
  const unassignedCount = confirmedGuests.length - assignedConfirmed.length;

  const confirmedByFamily = new Map<string, SolverGuest[]>();
  for (const g of confirmedGuests) {
    if (!g.familyId) continue;
    const list = confirmedByFamily.get(g.familyId) ?? [];
    list.push(g);
    confirmedByFamily.set(g.familyId, list);
  }

  let familiesTogetherCount = 0;
  let totalFamiliesWithMultipleConfirmed = 0;
  let familyCohesionPoints = 0;
  let familyCohesionMax = 0;

  for (const fam of families) {
    if (!fam.prioritizeTogether) continue;
    const members = confirmedByFamily.get(fam.id) ?? [];
    if (members.length < 2) continue;
    totalFamiliesWithMultipleConfirmed += 1;
    familyCohesionMax += members.length;

    const tableCounts = new Map<string, number>();
    for (const m of members) {
      const a = assignments[m.id];
      if (a) {
        tableCounts.set(a.tableId, (tableCounts.get(a.tableId) ?? 0) + 1);
      }
    }
    const maxAtOneTable = Math.max(0, ...tableCounts.values());
    const assignedMembers = members.filter((m) => Boolean(assignments[m.id])).length;
    if (assignedMembers === members.length && tableCounts.size === 1) {
      familiesTogetherCount += 1;
      familyCohesionPoints += members.length;
    } else if (members.length > 10 && assignedMembers === members.length && tableCounts.size === 2) {
      familiesTogetherCount += 1;
      familyCohesionPoints += members.length;
    } else {
      familyCohesionPoints += maxAtOneTable;
    }
  }

  const warmGuests = confirmedGuests.filter((g) => g.warmSeatingPreferred);
  const warmSatisfied = warmGuests.filter((g) => {
    const a = assignments[g.id];
    const tbl = a ? tablesById.get(a.tableId) : undefined;
    return Boolean(tbl?.isWarm && !tbl.isColdDraught);
  }).length;

  let companionPairsTotal = 0;
  let companionPairsSatisfied = 0;
  const seenPairs = new Set<string>();
  const guestsById = new Map(confirmedGuests.map((g) => [g.id, g]));
  for (const g of confirmedGuests) {
    const companions = togetherMap.get(g.id);
    if (!companions) continue;
    for (const compId of companions) {
      if (!guestsById.has(compId)) continue;
      const key = [g.id, compId].sort().join('::');
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      companionPairsTotal += 1;
      const a1 = assignments[g.id];
      const a2 = assignments[compId];
      if (a1 && a2 && a1.tableId === a2.tableId) {
        companionPairsSatisfied += 1;
      }
    }
  }

  const vipGuests = confirmedGuests.filter((g) => g.isVip);
  const vipSatisfied = vipGuests.filter((g) => {
    const a = assignments[g.id];
    const tbl = a ? tablesById.get(a.tableId) : undefined;
    return Boolean(tbl?.isVipPreferred);
  }).length;

  const prevEntries = Object.values(previousAssignments).filter((p) => guestsById.has(p.guestId));
  let movedCount = 0;
  let stayedCount = 0;
  for (const prev of prevEntries) {
    const curr = assignments[prev.guestId];
    if (curr && curr.tableId === prev.tableId) {
      stayedCount += 1;
    } else {
      movedCount += 1;
    }
  }

  const accessibleRequiredGuests = confirmedGuests.filter((g) => g.wheelchairRequired);
  const accessibleAccommodated = accessibleRequiredGuests.filter((g) => {
    const a = assignments[g.id];
    const tbl = a ? tablesById.get(a.tableId) : undefined;
    return Boolean(tbl?.isAccessible);
  }).length;

  const preferences: PreferenceSatisfaction[] = [
    {
      category: 'family_together',
      label: 'Family Cohesion',
      satisfied: familyCohesionPoints,
      total: familyCohesionMax,
      percentage: familyCohesionMax > 0 ? Math.round((familyCohesionPoints / familyCohesionMax) * 100) : null,
    },
    {
      category: 'elderly_warm_seating',
      label: 'Warm Seating for Seniors',
      satisfied: warmSatisfied,
      total: warmGuests.length,
      percentage: warmGuests.length > 0 ? Math.round((warmSatisfied / warmGuests.length) * 100) : null,
    },
    {
      category: 'preferred_companions',
      label: 'Preferred Companions',
      satisfied: companionPairsSatisfied,
      total: companionPairsTotal,
      percentage:
        companionPairsTotal > 0 ? Math.round((companionPairsSatisfied / companionPairsTotal) * 100) : null,
    },
    {
      category: 'vip_location',
      label: 'VIP Bay Placement',
      satisfied: vipSatisfied,
      total: vipGuests.length,
      percentage: vipGuests.length > 0 ? Math.round((vipSatisfied / vipGuests.length) * 100) : null,
    },
    {
      category: 'seating_stability',
      label: 'Seating Stability',
      satisfied: stayedCount,
      total: prevEntries.length,
      percentage: prevEntries.length > 0 ? Math.round((stayedCount / prevEntries.length) * 100) : null,
    },
  ];

  const weightMap: Record<PreferenceSatisfaction['category'], number> = {
    family_together: weights.familyCohesion,
    elderly_warm_seating: weights.warmSeating,
    preferred_companions: weights.preferredCompanions,
    vip_location: weights.vipPreferences,
    seating_stability: weights.seatingStability,
  };

  let weightedSum = 0;
  let activeWeightSum = 0;
  for (const pref of preferences) {
    if (pref.percentage === null) continue;
    const w = weightMap[pref.category];
    weightedSum += pref.percentage * w;
    activeWeightSum += w;
  }

  const overallScore = activeWeightSum > 0 ? Math.round(weightedSum / activeWeightSum) : 100;

  return {
    overallScore,
    isHardValid: hardViolations.length === 0 && unassignedCount === 0,
    hardViolations,
    preferences,
    assignedCount: assignedConfirmed.length,
    unassignedCount,
    movedCount,
    familiesTogetherCount,
    totalFamiliesWithMultipleConfirmed,
    accessibleAccommodated,
    accessibleRequired: accessibleRequiredGuests.length,
    warmSatisfied,
    warmPreferred: warmGuests.length,
  };
}

/**
 * Deterministic Node.js seating solver ported from the frontend heuristic solver.
 * Interface is intentionally pure (SolverInput -> SolverResult) so a future
 * Python OR-Tools CP-SAT worker can plug in behind the same optimization service contract.
 */
export function runSeatingOptimization(input: SolverInput): SolverResult {
  const startTime = performance.now();
  const {
    eventId,
    guests,
    families,
    tables: rawTables,
    conflicts,
    previousAssignments,
    weights,
    trigger,
    preserveExistingWhenValid = false,
  } = input;

  const warnings: string[] = [];
  const confirmedGuests = guests
    .filter((g) => g.rsvpStatus === 'CONFIRMED')
    .sort((a, b) => a.id.localeCompare(b.id));

  const guestsById = new Map(guests.map((g) => [g.id, g]));
  const tables = [...rawTables].sort((a, b) => a.tableNumber - b.tableNumber);
  const tablesById = new Map(tables.map((t) => [t.id, t]));
  const conflictMap = buildConflictMap(guests, conflicts);
  const togetherMap = buildTogetherMap(guests, conflicts);

  const assignments: Record<string, SolverAssignment> = {};
  const tableOccupancy = new Map<string, string[]>();
  for (const t of tables) {
    tableOccupancy.set(t.id, []);
  }

  const nextSeatNumber = (tableId: string): number => {
    const used = new Set(
      (tableOccupancy.get(tableId) ?? [])
        .map((gid) => assignments[gid]?.seatNumber)
        .filter((s): s is number => typeof s === 'number'),
    );
    const cap = tablesById.get(tableId)?.capacity ?? 10;
    for (let s = 1; s <= cap; s += 1) {
      if (!used.has(s)) return s;
    }
    return used.size + 1;
  };

  for (const prev of Object.values(previousAssignments)) {
    const guest = guestsById.get(prev.guestId);
    const table = tablesById.get(prev.tableId);
    if (!guest || !table || guest.rsvpStatus !== 'CONFIRMED') continue;
    if (prev.locked || table.locked) {
      assignments[guest.id] = { ...prev, locked: true };
      tableOccupancy.get(table.id)?.push(guest.id);
    }
  }

  if (preserveExistingWhenValid) {
    for (const prev of Object.values(previousAssignments)) {
      if (assignments[prev.guestId]) continue;
      const guest = guestsById.get(prev.guestId);
      const table = tablesById.get(prev.tableId);
      if (!guest || !table || guest.rsvpStatus !== 'CONFIRMED') continue;
      const check = checkMoveValidity(guest, table, assignments, guestsById, tablesById, conflicts);
      if (check.valid) {
        assignments[guest.id] = { ...prev };
        tableOccupancy.get(table.id)?.push(guest.id);
      }
    }
  }

  const isAssigned = (guestId: string) => Boolean(assignments[guestId]);

  const canSitAt = (guest: SolverGuest, table: SolverTable): boolean => {
    if (table.locked) return false;
    const occIds = tableOccupancy.get(table.id) ?? [];
    if (occIds.length >= table.capacity) return false;
    if (guest.wheelchairRequired && !table.isAccessible) return false;
    const avoidSet = conflictMap.get(guest.id);
    if (avoidSet) {
      for (const occId of occIds) {
        if (avoidSet.has(occId) || conflictMap.get(occId)?.has(guest.id)) return false;
      }
    }
    return true;
  };

  const scoreTableForGuest = (guest: SolverGuest, table: SolverTable): number => {
    const occIds = tableOccupancy.get(table.id) ?? [];
    const occGuests = occIds
      .map((id) => guestsById.get(id))
      .filter((g): g is SolverGuest => Boolean(g));

    let score = 0;

    const familyCount = guest.familyId
      ? occGuests.filter((g) => g.familyId === guest.familyId).length
      : 0;
    score += familyCount * (weights.familyCohesion * 4.5);

    if (familyCount === 0 && guest.familyId) {
      let bestFamilyDist = Infinity;
      for (const other of confirmedGuests) {
        const otherAssignment = assignments[other.id];
        if (other.familyId === guest.familyId && otherAssignment) {
          const otherTbl = tablesById.get(otherAssignment.tableId);
          if (otherTbl) bestFamilyDist = Math.min(bestFamilyDist, tableDistance(table, otherTbl));
        }
      }
      if (bestFamilyDist < Infinity) {
        score += Math.max(0, 40 - bestFamilyDist / 12);
      }
    }

    if (guest.warmSeatingPreferred) {
      if (table.isWarm) score += weights.warmSeating * 3.5;
      if (table.isColdDraught) score -= weights.warmSeating * 4;
    } else if (table.isColdDraught) {
      score -= 8;
    }

    const companions = togetherMap.get(guest.id);
    if (companions) {
      for (const compId of companions) {
        if (occIds.includes(compId)) score += weights.preferredCompanions * 3;
      }
    }

    if (guest.isVip && table.isVipPreferred) {
      score += weights.vipPreferences * 3.2;
    }

    if (previousAssignments[guest.id]?.tableId === table.id) {
      score += weights.seatingStability * 2.5;
    }

    if (!guest.wheelchairRequired && table.isAccessible) {
      score -= 12;
    }
    if (!guest.warmSeatingPreferred && table.isWarm) {
      score -= 6;
    }

    score -= table.tableNumber * 0.001;
    return score;
  };

  const familySizeMap = new Map<string, number>();
  for (const g of confirmedGuests) {
    if (!g.familyId) continue;
    familySizeMap.set(g.familyId, (familySizeMap.get(g.familyId) ?? 0) + 1);
  }

  const unassignedQueue = confirmedGuests
    .filter((g) => !isAssigned(g.id))
    .sort((a, b) => {
      if (a.wheelchairRequired !== b.wheelchairRequired) return a.wheelchairRequired ? -1 : 1;
      const aConf = conflictMap.get(a.id)?.size ?? 0;
      const bConf = conflictMap.get(b.id)?.size ?? 0;
      if (aConf !== bConf) return bConf - aConf;
      if (a.warmSeatingPreferred !== b.warmSeatingPreferred) return a.warmSeatingPreferred ? -1 : 1;
      if (a.isVip !== b.isVip) return a.isVip ? -1 : 1;
      const famDiff = (familySizeMap.get(b.familyId) ?? 0) - (familySizeMap.get(a.familyId) ?? 0);
      if (famDiff !== 0) return famDiff;
      const famCmp = a.familyId.localeCompare(b.familyId);
      if (famCmp !== 0) return famCmp;
      return a.id.localeCompare(b.id);
    });

  const processedIds = new Set<string>();
  for (const seedGuest of unassignedQueue) {
    if (processedIds.has(seedGuest.id) || isAssigned(seedGuest.id)) continue;

    const famMembers = seedGuest.familyId
      ? unassignedQueue.filter(
          (g) => !isAssigned(g.id) && !processedIds.has(g.id) && g.familyId === seedGuest.familyId,
        )
      : [seedGuest];

    if (famMembers.length > 1) {
      const rankedTables = [...tables].sort((t1, t2) => {
        const fit1 = famMembers.filter((m) => canSitAt(m, t1)).length;
        const fit2 = famMembers.filter((m) => canSitAt(m, t2)).length;
        const cap1 = t1.capacity - (tableOccupancy.get(t1.id)?.length ?? 0);
        const cap2 = t2.capacity - (tableOccupancy.get(t2.id)?.length ?? 0);
        const canFitAll1 = fit1 === famMembers.length && cap1 >= famMembers.length ? 1 : 0;
        const canFitAll2 = fit2 === famMembers.length && cap2 >= famMembers.length ? 1 : 0;
        if (canFitAll1 !== canFitAll2) return canFitAll2 - canFitAll1;
        return scoreTableForGuest(seedGuest, t2) - scoreTableForGuest(seedGuest, t1);
      });

      const primaryTable = rankedTables[0];
      if (primaryTable) {
        for (const member of famMembers) {
          if (canSitAt(member, primaryTable)) {
            assignments[member.id] = {
              guestId: member.id,
              tableId: primaryTable.id,
              seatNumber: nextSeatNumber(primaryTable.id),
              locked: false,
              explanation: '',
            };
            tableOccupancy.get(primaryTable.id)?.push(member.id);
            processedIds.add(member.id);
          }
        }
      }
    }

    for (const member of famMembers) {
      if (isAssigned(member.id)) continue;
      processedIds.add(member.id);
      const validTables = tables.filter((t) => canSitAt(member, t));
      if (validTables.length > 0) {
        validTables.sort(
          (t1, t2) => scoreTableForGuest(member, t2) - scoreTableForGuest(member, t1),
        );
        const chosen = validTables[0];
        if (chosen) {
          assignments[member.id] = {
            guestId: member.id,
            tableId: chosen.id,
            seatNumber: nextSeatNumber(chosen.id),
            locked: false,
            explanation: '',
          };
          tableOccupancy.get(chosen.id)?.push(member.id);
        }
        continue;
      }

      let relocated = false;
      for (const targetTbl of tables) {
        if (targetTbl.locked) continue;
        if (member.wheelchairRequired && !targetTbl.isAccessible) continue;
        const avoidMember = conflictMap.get(member.id);
        const occIds = tableOccupancy.get(targetTbl.id) ?? [];
        const hasConflictWithTarget = occIds.some(
          (oid) => avoidMember?.has(oid) || conflictMap.get(oid)?.has(member.id),
        );
        if (hasConflictWithTarget) continue;

        for (const occupantId of occIds) {
          const occupant = guestsById.get(occupantId);
          const occAssignment = assignments[occupantId];
          if (!occupant || !occAssignment || occAssignment.locked) continue;
          if (member.wheelchairRequired && occupant.wheelchairRequired) continue;

          const fallbackTables = tables.filter(
            (ft) => ft.id !== targetTbl.id && canSitAt(occupant, ft),
          );
          if (fallbackTables.length > 0) {
            fallbackTables.sort(
              (t1, t2) => scoreTableForGuest(occupant, t2) - scoreTableForGuest(occupant, t1),
            );
            const newHome = fallbackTables[0];
            if (!newHome) continue;
            tableOccupancy.set(
              targetTbl.id,
              (tableOccupancy.get(targetTbl.id) ?? []).filter((id) => id !== occupantId),
            );
            tableOccupancy.get(newHome.id)?.push(occupantId);
            assignments[occupantId] = {
              guestId: occupantId,
              tableId: newHome.id,
              seatNumber: nextSeatNumber(newHome.id),
              locked: false,
              explanation: '',
            };
            if (canSitAt(member, targetTbl)) {
              assignments[member.id] = {
                guestId: member.id,
                tableId: targetTbl.id,
                seatNumber: nextSeatNumber(targetTbl.id),
                locked: false,
                explanation: '',
              };
              tableOccupancy.get(targetTbl.id)?.push(member.id);
              relocated = true;
              break;
            }
          }
        }
        if (relocated) break;
      }
    }
  }

  if (!preserveExistingWhenValid) {
    for (let pass = 0; pass < 2; pass += 1) {
      let improved = false;
      for (const guest of confirmedGuests) {
        const curr = assignments[guest.id];
        if (!curr || curr.locked) continue;
        const currTable = tablesById.get(curr.tableId);
        if (!currTable || currTable.locked) continue;

        const currentScore = scoreTableForGuest(guest, currTable);
        let bestTable: SolverTable | null = null;
        let bestScore = currentScore + 5;

        for (const candidate of tables) {
          if (candidate.id === currTable.id) continue;
          if (!canSitAt(guest, candidate)) continue;
          const s = scoreTableForGuest(guest, candidate);
          if (s > bestScore) {
            bestScore = s;
            bestTable = candidate;
          }
        }

        if (bestTable) {
          const oldList = tableOccupancy.get(currTable.id) ?? [];
          tableOccupancy.set(
            currTable.id,
            oldList.filter((id) => id !== guest.id),
          );
          tableOccupancy.get(bestTable.id)?.push(guest.id);
          assignments[guest.id] = {
            guestId: guest.id,
            tableId: bestTable.id,
            seatNumber: nextSeatNumber(bestTable.id),
            locked: false,
            explanation: '',
          };
          improved = true;
        }
      }
      if (!improved) break;
    }
  }

  for (const assignment of Object.values(assignments)) {
    const guest = guestsById.get(assignment.guestId);
    const table = tablesById.get(assignment.tableId);
    if (!guest || !table) continue;
    const occGuests = (tableOccupancy.get(table.id) ?? [])
      .map((id) => guestsById.get(id))
      .filter((g): g is SolverGuest => Boolean(g));
    assignment.explanation = generateGuestExplanation(
      guest,
      table,
      occGuests,
      conflictMap,
      assignment.locked,
    );
  }

  const unassigned: UnassignedReason[] = [];
  for (const guest of confirmedGuests) {
    if (assignments[guest.id]) continue;
    const totalSeats = tables.reduce((sum, t) => sum + (t.locked ? 0 : t.capacity), 0);
    const occupiedSeats = Object.keys(assignments).length;
    const accessibleSeats = tables
      .filter((t) => t.isAccessible && !t.locked)
      .reduce((sum, t) => sum + t.capacity, 0);
    const accessibleUsed = Object.values(assignments).filter(
      (a) => tablesById.get(a.tableId)?.isAccessible,
    ).length;

    let reason = 'No valid table with remaining capacity satisfied all mandatory constraints.';
    if (guest.wheelchairRequired && accessibleUsed >= accessibleSeats) {
      reason = `All ${accessibleSeats} wheelchair-accessible seats are occupied.`;
    } else if (occupiedSeats >= totalSeats) {
      reason = `Venue capacity reached (${occupiedSeats}/${totalSeats} seats occupied).`;
    } else if ((conflictMap.get(guest.id)?.size ?? 0) > 0) {
      reason = 'Remaining open tables contain mandatory separation conflict guests.';
    }

    unassigned.push({
      guestId: guest.id,
      guestName: guest.fullName,
      reason,
    });
  }

  const breakdown = computeOptimizationBreakdown(
    guests,
    families,
    tables,
    assignments,
    previousAssignments,
    conflicts,
    weights,
  );

  if (breakdown.hardViolations.length > 0) {
    warnings.push(
      `${breakdown.hardViolations.length} hard constraint conflict(s) exist in locked assignments and require manual resolution.`,
    );
  }
  if (unassigned.length > 0) {
    warnings.push(
      `${unassigned.length} confirmed guest(s) could not be assigned without violating hard constraints.`,
    );
  }

  const changedAssignments: SolverChangedAssignment[] = [];
  for (const guest of confirmedGuests) {
    const prev = previousAssignments[guest.id];
    const curr = assignments[guest.id];
    const prevTbl = prev ? tablesById.get(prev.tableId) : undefined;
    const currTbl = curr ? tablesById.get(curr.tableId) : undefined;
    if ((prev?.tableId ?? null) !== (curr?.tableId ?? null)) {
      changedAssignments.push({
        guestId: guest.id,
        guestName: guest.fullName,
        fromTableId: prev?.tableId ?? null,
        fromTableName: prevTbl?.name ?? null,
        toTableId: curr?.tableId ?? null,
        toTableName: currTbl?.name ?? null,
      });
    }
  }

  const durationMs = Math.max(1, Math.round(performance.now() - startTime));
  const hasHardViolations = breakdown.hardViolations.length > 0;
  const planStatusLabel: SolverResult['planStatusLabel'] = hasHardViolations
    ? 'Constraint Conflict'
    : unassigned.length > 0
      ? 'Partial Plan (Unassigned Guests)'
      : 'Valid Plan';

  return {
    eventId,
    timestamp: new Date().toISOString(),
    trigger,
    status: hasHardViolations ? 'INFEASIBLE' : 'COMPLETED',
    planStatusLabel,
    durationMs,
    breakdown,
    assignments,
    unassigned,
    changedAssignments,
    warnings,
  };
}
