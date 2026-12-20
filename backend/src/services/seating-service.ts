import {
  OptimizationJobStatus,
  OptimizationJobType,
  SeatingPlanStatus,
  type Prisma,
} from '@prisma/client';
import { prisma } from '../config/database.js';
import { ApiError } from '../errors/api-error.js';
import {
  DEFAULT_SOLVER_WEIGHTS,
  checkMoveValidity,
  runSeatingOptimization,
  validateSeatingPlan,
  type SolverAssignment,
  type SolverConflictPair,
  type SolverFamily,
  type SolverGuest,
  type SolverTable,
  type SolverWeights,
} from './seating-solver.js';

function parseWeights(raw: unknown): SolverWeights {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_SOLVER_WEIGHTS };
  }
  const obj = raw as Record<string, unknown>;
  const num = (key: keyof SolverWeights) =>
    typeof obj[key] === 'number' && Number.isFinite(obj[key])
      ? (obj[key] as number)
      : DEFAULT_SOLVER_WEIGHTS[key];
  return {
    familyCohesion: num('familyCohesion'),
    warmSeating: num('warmSeating'),
    preferredCompanions: num('preferredCompanions'),
    vipPreferences: num('vipPreferences'),
    seatingStability: num('seatingStability'),
  };
}

async function loadSolverContext(tx: Prisma.TransactionClient, eventId: string) {
  const [event, familiesRaw, guestsRaw, tablesRaw, constraintsRaw] = await Promise.all([
    tx.event.findUnique({ where: { id: eventId } }),
    tx.familyGroup.findMany({ where: { eventId } }),
    tx.guest.findMany({
      where: { eventId },
      include: { familyGroup: { select: { name: true } } },
    }),
    tx.venueTable.findMany({ where: { eventId }, orderBy: { tableNumber: 'asc' } }),
    tx.seatingConstraint.findMany({ where: { eventId } }),
  ]);

  if (!event) {
    throw new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found');
  }

  const families: SolverFamily[] = familiesRaw.map((f) => ({
    id: f.id,
    name: f.name,
    prioritizeTogether: f.prioritizeTogether,
    allowAdjacentSplit: f.allowAdjacentSplit,
  }));

  const guests: SolverGuest[] = guestsRaw.map((g) => ({
    id: g.id,
    fullName: g.fullName,
    familyId: g.familyGroupId ?? '',
    familyName: g.familyGroup?.name ?? 'Unassigned',
    rsvpStatus: g.rsvpStatus,
    wheelchairRequired: g.requiresAccessibility,
    warmSeatingPreferred: g.requiresDraughtFreeSeat || g.isElderly,
    isVip: g.isVip,
    preferredCompanions: g.preferredCompanionIds,
    avoidGuestIds: [],
  }));

  const tables: SolverTable[] = tablesRaw.map((t, index) => ({
    id: t.id,
    name: t.name?.trim() || `Table ${t.tableNumber}`,
    tableNumber: t.tableNumber,
    capacity: t.capacity,
    zone: t.zone,
    isWarm: t.zone === 'WARM',
    isAccessible: t.isAccessible,
    accessibleSeatCapacity: t.accessibleSeatCapacity,
    isColdDraught: t.nearDraught || t.zone === 'COLD',
    isVipPreferred: t.isVipPreferred,
    locked: t.locked,
    x: t.positionX ?? 120 + (index % 8) * 145,
    y: t.positionY ?? 200 + Math.floor(index / 8) * 130,
  }));

  const conflicts: SolverConflictPair[] = constraintsRaw.map((c) => ({
    guestAId: c.guestAId,
    guestBId: c.guestBId,
    constraintType: c.constraintType,
  }));

  return {
    event,
    families,
    guests,
    tables,
    conflicts,
    weights: parseWeights(event.weights),
  };
}

export async function listPlans(eventId: string) {
  return prisma.seatingPlan.findMany({
    where: { eventId },
    orderBy: { version: 'desc' },
    include: { _count: { select: { assignments: true } } },
  });
}

export async function getActivePlan(eventId: string, staffOnlyPublished = false) {
  const statusFilter: SeatingPlanStatus[] = staffOnlyPublished
    ? [SeatingPlanStatus.PUBLISHED]
    : [SeatingPlanStatus.PUBLISHED, SeatingPlanStatus.APPROVED, SeatingPlanStatus.DRAFT];

  const plan = await prisma.seatingPlan.findFirst({
    where: { eventId, status: { in: statusFilter } },
    orderBy: { version: 'desc' },
    include: { assignments: true },
  });
  return plan;
}

export async function getPlanById(eventId: string, planId: string) {
  const plan = await prisma.seatingPlan.findFirst({
    where: { id: planId, eventId },
    include: { assignments: true },
  });
  if (!plan) {
    throw new ApiError(404, 'PLAN_NOT_FOUND', 'Seating plan not found in this event');
  }
  return plan;
}

export async function runAndPersistOptimization(
  eventId: string,
  userId: string,
  options: { jobType: OptimizationJobType; preserveExistingWhenValid?: boolean },
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "events" WHERE "id" = ${eventId}::uuid FOR UPDATE
    `;
    if (rows.length === 0) {
      throw new ApiError(404, 'EVENT_NOT_FOUND', 'The event was not found');
    }

    const activeJob = await tx.optimizationJob.findFirst({
      where: {
        eventId,
        status: { in: [OptimizationJobStatus.QUEUED, OptimizationJobStatus.PROCESSING] },
      },
      select: { id: true },
    });
    if (activeJob) {
      throw new ApiError(
        409,
        'OPTIMIZATION_IN_PROGRESS',
        'An optimization job is already running for this event.',
      );
    }

    const ctx = await loadSolverContext(tx, eventId);
    const previousPlan = await tx.seatingPlan.findFirst({
      where: { eventId },
      orderBy: { version: 'desc' },
      include: { assignments: true },
    });

    const previousAssignments: Record<string, SolverAssignment> = {};
    for (const a of previousPlan?.assignments ?? []) {
      previousAssignments[a.guestId] = {
        guestId: a.guestId,
        tableId: a.tableId,
        seatNumber: a.seatNumber ?? 1,
        locked: a.locked,
        explanation: a.assignmentReason ?? '',
      };
    }

    const job = await tx.optimizationJob.create({
      data: {
        eventId,
        requestedBy: userId,
        status: OptimizationJobStatus.PROCESSING,
        jobType: options.jobType,
        inputVersion: ctx.event.seatingInputVersion,
        inputSnapshot: {
          guestCount: ctx.guests.length,
          tableCount: ctx.tables.length,
          constraintCount: ctx.conflicts.length,
          weights: ctx.weights,
        } as unknown as Prisma.InputJsonValue,
        startedAt: new Date(),
      },
    });

    const result = runSeatingOptimization({
      eventId,
      guests: ctx.guests,
      families: ctx.families,
      tables: ctx.tables,
      conflicts: ctx.conflicts,
      previousAssignments,
      weights: ctx.weights,
      trigger: options.jobType,
      preserveExistingWhenValid: options.preserveExistingWhenValid ?? false,
    });

    const nextVersion = (previousPlan?.version ?? 0) + 1;
    const plan = await tx.seatingPlan.create({
      data: {
        eventId,
        version: nextVersion,
        status: SeatingPlanStatus.DRAFT,
        score: result.breakdown.overallScore,
        previousPlanId: previousPlan?.id ?? null,
        inputVersion: ctx.event.seatingInputVersion,
        createdBy: userId,
      },
    });

    const assignmentList = Object.values(result.assignments);
    if (assignmentList.length > 0) {
      await tx.seatingAssignment.createMany({
        data: assignmentList.map((a) => ({
          eventId,
          planId: plan.id,
          guestId: a.guestId,
          tableId: a.tableId,
          seatNumber: a.seatNumber,
          locked: a.locked,
          assignmentReason: a.explanation,
        })),
      });
    }

    const updatedJob = await tx.optimizationJob.update({
      where: { id: job.id },
      data: {
        status:
          result.status === 'INFEASIBLE'
            ? OptimizationJobStatus.INFEASIBLE
            : OptimizationJobStatus.COMPLETED,
        resultPlanId: plan.id,
        errorDetails:
          result.breakdown.hardViolations.length > 0 || result.unassigned.length > 0
            ? ({
                hardViolations: result.breakdown.hardViolations,
                unassigned: result.unassigned,
                warnings: result.warnings,
              } as unknown as Prisma.InputJsonValue)
            : undefined,
        completedAt: new Date(),
      },
    });

    return {
      job: updatedJob,
      plan: {
        ...plan,
        assignments: assignmentList.map((a) => ({
          eventId,
          planId: plan.id,
          guestId: a.guestId,
          tableId: a.tableId,
          seatNumber: a.seatNumber,
          locked: a.locked,
          assignmentReason: a.explanation,
        })),
      },
      result,
    };
  });
}

export async function listOptimizationJobs(eventId: string) {
  return prisma.optimizationJob.findMany({
    where: { eventId },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });
}

export async function getOptimizationJob(eventId: string, jobId: string) {
  const job = await prisma.optimizationJob.findFirst({ where: { id: jobId, eventId } });
  if (!job) {
    throw new ApiError(404, 'JOB_NOT_FOUND', 'Optimization job not found in this event');
  }
  return job;
}

export async function assignSeatManually(
  eventId: string,
  planId: string,
  input: { guestId: string; tableId: string; seatNumber?: number | undefined; locked?: boolean | undefined },
) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.seatingPlan.findFirst({
      where: { id: planId, eventId },
      include: { assignments: true },
    });
    if (!plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Seating plan not found');
    if (plan.status === SeatingPlanStatus.ARCHIVED) {
      throw new ApiError(
        409,
        'PLAN_ARCHIVED',
        'Archived seating plans cannot be modified directly.',
      );
    }
    if (plan.status === SeatingPlanStatus.PUBLISHED) {
      throw new ApiError(
        409,
        'PLAN_IMMUTABLE',
        'Published plans are immutable. Run optimization or create a draft plan to make changes.',
      );
    }

    const ctx = await loadSolverContext(tx, eventId);
    const guestsById = new Map(ctx.guests.map((g) => [g.id, g]));
    const tablesById = new Map(ctx.tables.map((t) => [t.id, t]));
    const guest = guestsById.get(input.guestId);
    const table = tablesById.get(input.tableId);
    if (!guest) throw new ApiError(404, 'GUEST_NOT_FOUND', 'Guest not found');
    if (!table) throw new ApiError(404, 'TABLE_NOT_FOUND', 'Table not found');

    const map: Record<string, SolverAssignment> = {};
    for (const a of plan.assignments) {
      map[a.guestId] = {
        guestId: a.guestId,
        tableId: a.tableId,
        seatNumber: a.seatNumber ?? 1,
        locked: a.locked,
        explanation: a.assignmentReason ?? '',
      };
    }

    const check = checkMoveValidity(guest, table, map, guestsById, tablesById, ctx.conflicts);
    if (!check.valid) {
      throw new ApiError(409, 'CONSTRAINT_VIOLATION', check.reason ?? 'Invalid seat assignment');
    }

    const usedSeats = new Set(
      plan.assignments
        .filter((a) => a.tableId === table.id && a.guestId !== guest.id)
        .map((a) => a.seatNumber)
        .filter((s): s is number => typeof s === 'number'),
    );
    let seatNumber = input.seatNumber ?? 1;
    if (!input.seatNumber) {
      for (let s = 1; s <= table.capacity; s += 1) {
        if (!usedSeats.has(s)) {
          seatNumber = s;
          break;
        }
      }
    }

    return tx.seatingAssignment.upsert({
      where: { planId_guestId: { planId, guestId: guest.id } },
      create: {
        eventId,
        planId,
        guestId: guest.id,
        tableId: table.id,
        seatNumber,
        locked: input.locked ?? false,
        assignmentReason: `Manually assigned to ${table.name}`,
      },
      update: {
        tableId: table.id,
        seatNumber,
        ...(input.locked === undefined ? {} : { locked: input.locked }),
        assignmentReason: `Manually assigned to ${table.name}`,
      },
    });
  });
}

export async function swapSeatsManually(
  eventId: string,
  planId: string,
  guestAId: string,
  guestBId: string,
) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.seatingPlan.findFirst({
      where: { id: planId, eventId },
      include: { assignments: true },
    });
    if (!plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Seating plan not found');
    if (plan.status === SeatingPlanStatus.ARCHIVED) {
      throw new ApiError(
        409,
        'PLAN_ARCHIVED',
        'Archived seating plans cannot be modified directly.',
      );
    }
    if (plan.status === SeatingPlanStatus.PUBLISHED) {
      throw new ApiError(409, 'PLAN_IMMUTABLE', 'Published plans cannot be modified directly.');
    }

    const aAssign = plan.assignments.find((a) => a.guestId === guestAId);
    const bAssign = plan.assignments.find((a) => a.guestId === guestBId);
    if (!aAssign || !bAssign) {
      throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Both guests must be assigned to swap seats.');
    }
    if (aAssign.locked || bAssign.locked) {
      throw new ApiError(409, 'ASSIGNMENT_LOCKED', 'Locked seats cannot be swapped.');
    }

    const ctx = await loadSolverContext(tx, eventId);
    const map: Record<string, SolverAssignment> = {};
    for (const a of plan.assignments) {
      map[a.guestId] = {
        guestId: a.guestId,
        tableId: a.tableId,
        seatNumber: a.seatNumber ?? 1,
        locked: a.locked,
        explanation: a.assignmentReason ?? '',
      };
    }
    map[guestAId] = { ...map[guestAId]!, tableId: bAssign.tableId, seatNumber: bAssign.seatNumber ?? 1 };
    map[guestBId] = { ...map[guestBId]!, tableId: aAssign.tableId, seatNumber: aAssign.seatNumber ?? 1 };

    const violations = validateSeatingPlan(ctx.guests, ctx.tables, map, ctx.conflicts);
    if (violations.length > 0) {
      throw new ApiError(
        409,
        'CONSTRAINT_VIOLATION',
        violations[0]?.message ?? 'Swap violates a hard constraint.',
      );
    }

    const [updatedA, updatedB] = await Promise.all([
      tx.seatingAssignment.update({
        where: { id: aAssign.id },
        data: { tableId: bAssign.tableId, seatNumber: bAssign.seatNumber },
      }),
      tx.seatingAssignment.update({
        where: { id: bAssign.id },
        data: { tableId: aAssign.tableId, seatNumber: aAssign.seatNumber },
      }),
    ]);

    return { swapped: true, assignments: [updatedA, updatedB] };
  });
}

export async function removeSeatAssignment(eventId: string, planId: string, guestId: string) {
  const plan = await prisma.seatingPlan.findFirst({ where: { id: planId, eventId } });
  if (!plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Seating plan not found');
  if (plan.status === SeatingPlanStatus.ARCHIVED) {
    throw new ApiError(409, 'PLAN_ARCHIVED', 'Archived seating plans cannot be modified directly.');
  }
  if (plan.status === SeatingPlanStatus.PUBLISHED) {
    throw new ApiError(409, 'PLAN_IMMUTABLE', 'Published plans cannot be modified directly.');
  }
  await prisma.seatingAssignment.deleteMany({ where: { eventId, planId, guestId } });
  return { deleted: true };
}

export async function transitionPlanStatus(
  eventId: string,
  planId: string,
  targetStatus: 'APPROVED' | 'PUBLISHED' | 'ARCHIVED',
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    const plan = await tx.seatingPlan.findFirst({
      where: { id: planId, eventId },
      include: { assignments: true },
    });
    if (!plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Seating plan not found');
    if (plan.status === SeatingPlanStatus.ARCHIVED && targetStatus !== 'ARCHIVED') {
      throw new ApiError(
        409,
        'PLAN_ARCHIVED',
        'Archived or rejected seating plans cannot be approved or published.',
      );
    }
    if (plan.status === SeatingPlanStatus.ARCHIVED && targetStatus === 'ARCHIVED') {
      return plan;
    }

    if (targetStatus === 'PUBLISHED') {
      const ctx = await loadSolverContext(tx, eventId);
      const map: Record<string, SolverAssignment> = {};
      for (const a of plan.assignments) {
        map[a.guestId] = {
          guestId: a.guestId,
          tableId: a.tableId,
          seatNumber: a.seatNumber ?? 1,
          locked: a.locked,
          explanation: a.assignmentReason ?? '',
        };
      }
      const violations = validateSeatingPlan(ctx.guests, ctx.tables, map, ctx.conflicts);
      if (violations.length > 0) {
        throw new ApiError(
          409,
          'HARD_CONSTRAINT_VIOLATION',
          `Cannot publish seating plan with ${violations.length} hard constraint violation(s). First: ${violations[0]?.message}`,
        );
      }

      await tx.seatingPlan.updateMany({
        where: { eventId, status: SeatingPlanStatus.PUBLISHED, id: { not: planId } },
        data: { status: SeatingPlanStatus.ARCHIVED },
      });
    }

    return tx.seatingPlan.update({
      where: { id: planId },
      data: {
        status: targetStatus,
        ...(targetStatus === 'APPROVED' ? { approvedBy: userId, approvedAt: new Date() } : {}),
        ...(targetStatus === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
      },
    });
  });
}

// ---------- Public Privacy-Safe Table Finder ----------

export async function lookupGuestSeatPublic(eventId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 64) {
    throw new ApiError(400, 'INVALID_CODE', 'Enter a valid invitation code');
  }

  const guest = await prisma.guest.findFirst({
    where: {
      eventId,
      invitationCode: { equals: code, mode: 'insensitive' },
    },
    select: {
      id: true,
      fullName: true,
      invitationCode: true,
      rsvpStatus: true,
      familyGroup: { select: { name: true } },
    },
  });

  if (!guest) {
    throw new ApiError(404, 'INVITATION_NOT_FOUND', 'No invitation matched that code');
  }

  const publishedPlan = await prisma.seatingPlan.findFirst({
    where: { eventId, status: SeatingPlanStatus.PUBLISHED },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      assignments: {
        where: { guestId: guest.id },
        select: {
          seatNumber: true,
          table: {
            select: {
              name: true,
              tableNumber: true,
              zone: true,
              isAccessible: true,
              positionX: true,
              positionY: true,
            },
          },
        },
      },
    },
  });

  const assignment = publishedPlan?.assignments[0] ?? null;

  // Intentionally omits email, phone, notes, and conflict metadata for guest privacy.
  return {
    guestName: guest.fullName,
    familyName: guest.familyGroup?.name ?? null,
    invitationCode: guest.invitationCode,
    rsvpStatus: guest.rsvpStatus,
    seat: assignment
      ? {
          tableName: assignment.table.name || `Table ${assignment.table.tableNumber}`,
          tableNumber: assignment.table.tableNumber,
          seatNumber: assignment.seatNumber ?? 1,
          zone: assignment.table.zone,
          isAccessible: assignment.table.isAccessible,
          positionX: assignment.table.positionX,
          positionY: assignment.table.positionY,
        }
      : null,
  };
}
