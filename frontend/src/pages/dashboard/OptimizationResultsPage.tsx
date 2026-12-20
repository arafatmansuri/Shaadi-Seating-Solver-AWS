import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/primitives';
import { isBackendMode } from '@/config/env';
import { seatingApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails, useBackendPlanStore } from '@/store/useBackendSync';
import { useCurrentEventBreakdown, EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import type { ScenarioId } from '@/types';

const SCENARIOS: Array<{ id: ScenarioId; label: string; desc: string }> = [
  {
    id: 'default',
    label: 'Default Demo (394 Confirmed + 6 Pending)',
    desc: 'Baseline hackathon scenario with 400 total seats.',
  },
  {
    id: 'insufficient-capacity',
    label: 'Insufficient Capacity (420 Confirmed / 400 Seats)',
    desc: 'Verifies overflow handling and unassigned guest explanations.',
  },
  {
    id: 'insufficient-accessible',
    label: 'Insufficient Accessible Seats (35 / 20)',
    desc: 'Verifies hard wheelchair access enforcement.',
  },
  {
    id: 'conflicting-locks',
    label: 'Conflicting Locked Assignments',
    desc: 'Detects mandatory conflict between locked guests at Table 1.',
  },
  {
    id: 'oversized-family',
    label: 'Oversized Family (16 Members / 10-Seat Tables)',
    desc: 'Splits large family cleanly across nearby tables.',
  },
  {
    id: 'last-minute-cancellations',
    label: 'Last-Minute Cancellations (12 Declined)',
    desc: 'Frees seats after sudden cancellations.',
  },
  {
    id: 'all-seats-occupied',
    label: 'All 400 Seats Occupied',
    desc: 'Zero slack capacity full-house plan.',
  },
];

const WORKFLOW_STAGES = [
  'Validate Data',
  'Process Constraints',
  'Generate Plan',
  'Validate Plan',
  'Review Results',
];

export function OptimizationResultsPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const activeScenario = useWeddingStore((s) => s.activeScenario);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const history = useWeddingStore((s) => s.optimizationHistoryByEvent[activeEventId] ?? EMPTY_LIST);
  const runOptimization = useWeddingStore((s) => s.runOptimization);
  const loadScenario = useWeddingStore((s) => s.loadScenario);
  const breakdown = useCurrentEventBreakdown();
  const activePlanId = useBackendPlanStore((s) => s.activePlanId);
  const activePlanStatus = useBackendPlanStore((s) => s.activePlanStatus);
  const backendJobs = useBackendPlanStore((s) => s.jobs);
  const role = useActiveEventRole(activeEventId);
  const canOptimize = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;
  const canPublish = !isBackendMode() || role === 'ADMIN' || role === null;
  const [busy, setBusy] = React.useState(false);
  const backendMode = isBackendMode();

  const latestRun = history[0];
  const previousRun = history[1];
  const totalSeats = (venue?.tables ?? []).reduce((sum, t) => sum + t.capacity, 0);
  const utilization = totalSeats > 0 ? Math.round(((breakdown?.assignedCount ?? 0) / totalSeats) * 100) : 0;

  const handleRunOptimization = async () => {
    if (!backendMode) {
      const run = runOptimization('manual', false);
      toast.success(`Optimization finished in ${run.durationMs}ms`);
      return;
    }
    setBusy(true);
    try {
      await seatingApi.runOptimization(activeEventId, 'INITIAL', false);
      await refreshBackendEventDetails(activeEventId);
      toast.success('Backend seating optimization completed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setBusy(false);
    }
  };

  const handleApprovePlan = async () => {
    if (!activePlanId) return;
    setBusy(true);
    try {
      await seatingApi.approvePlan(activeEventId, activePlanId);
      await refreshBackendEventDetails(activeEventId);
      toast.success('Seating plan approved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishPlan = async () => {
    if (!activePlanId) return;
    setBusy(true);
    try {
      await seatingApi.publishPlan(activeEventId, activePlanId);
      await refreshBackendEventDetails(activeEventId);
      toast.success('Seating plan published for guests and check-in staff');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cannot publish plan');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Optimization Results</h1>
          <p className="text-sm text-[#737373]">
            Transparent constraint validation, weighted soft scoring, and before-and-after diffs.
            {backendMode && activePlanStatus && (
              <> Plan status: <strong>{activePlanStatus}</strong></>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {backendMode && canOptimize && activePlanId && activePlanStatus === 'DRAFT' && (
            <Button variant="outline" disabled={busy} onClick={() => void handleApprovePlan()}>
              Approve Plan
            </Button>
          )}
          {backendMode && canPublish && activePlanId && activePlanStatus !== 'PUBLISHED' && (
            <Button variant="outline" disabled={busy} onClick={() => void handlePublishPlan()}>
              Publish Plan
            </Button>
          )}
          {canOptimize && (
            <Button disabled={busy} onClick={() => void handleRunOptimization()}>
              <Sparkles className="h-4 w-4" />
              {busy
                ? 'Optimizing...'
                : backendMode
                  ? 'Run Server Optimization'
                  : 'Run Local Heuristic Solver'}
            </Button>
          )}
        </div>
      </div>

      {/* Local Workflow Pipeline */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm">Optimization Workflow Stages</CardTitle>
            <Badge variant="info">Local Demonstration Workflow (Pre-AWS Step Functions)</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            {WORKFLOW_STAGES.map((stage, idx) => (
              <div key={stage} className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-[#16835D]/30 bg-[#16835D]/10 px-3 py-1.5 text-xs font-medium text-[#16835D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{stage}</span>
                </div>
                {idx < WORKFLOW_STAGES.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Primary Metrics */}
      {breakdown && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#737373]">Soft Preference Score</p>
              <p className="mt-1 font-heading text-2xl font-bold text-[#8C6B2D] tabular-nums">
                {breakdown.overallScore}%
              </p>
              <p className="text-[11px] text-[#737373]">Weighted across active preferences</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#737373]">Mandatory Constraints</p>
              <p
                className={`mt-1 font-heading text-2xl font-bold tabular-nums ${
                  breakdown.isHardValid ? 'text-[#16835D]' : 'text-[#DC5555]'
                }`}
              >
                {breakdown.isHardValid ? 'Valid (0)' : `${breakdown.hardViolations.length} Issue(s)`}
              </p>
              <p className="text-[11px] text-[#737373]">
                {breakdown.unassignedCount} unassigned confirmed guest(s)
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#737373]">Table Utilization</p>
              <p className="mt-1 font-heading text-2xl font-bold tabular-nums">{utilization}%</p>
              <p className="text-[11px] text-[#737373]">
                {Object.keys(assignments).length} / {totalSeats} seats occupied
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#737373]">Measured Local Duration</p>
              <p className="mt-1 font-heading text-2xl font-bold tabular-nums">
                {latestRun?.durationMs ?? 0} ms
              </p>
              <p className="text-[11px] text-[#737373]">
                {latestRun?.changedAssignments.length ?? 0} changed assignment(s)
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Breakdown & Before/After */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Preference &amp; Accommodation Breakdown</CardTitle>
            <CardDescription>Computed directly from current seating state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {breakdown?.preferences.map((pref) => (
              <div key={pref.category} className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-[#242424]">{pref.label}</span>
                  <span className="tabular-nums text-[#737373]">
                    {pref.percentage === null
                      ? 'Not applicable'
                      : `${pref.satisfied}/${pref.total} (${pref.percentage}%)`}
                  </span>
                </div>
                <Progress value={pref.percentage ?? 100} />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3 border-t border-[#E8DFD0] pt-3 text-xs">
              <div className="rounded-xl bg-[#FAF8F3] p-3">
                <p className="text-[#737373]">Wheelchair Accommodated</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {breakdown?.accessibleAccommodated}/{breakdown?.accessibleRequired}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF8F3] p-3">
                <p className="text-[#737373]">Warm Seating Satisfied</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {breakdown?.warmSatisfied}/{breakdown?.warmPreferred}
                </p>
              </div>
            </div>

            {latestRun && latestRun.unassigned.length > 0 && (
              <div className="rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 p-3 text-xs">
                <p className="font-semibold text-[#B45309]">
                  Unassigned Confirmed Guests ({latestRun.unassigned.length})
                </p>
                <div className="mt-2 max-h-36 space-y-1 overflow-y-auto text-[#737373]">
                  {latestRun.unassigned.map((u) => (
                    <p key={u.guestId}>
                      • <strong>{u.guestName}:</strong> {u.reason}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Before &amp; After Reoptimization Comparison</CardTitle>
            <CardDescription>
              Compares latest solver run against previous seating arrangement
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {previousRun && latestRun ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3">
                  <p className="text-[#737373]">Previous Run</p>
                  <p className="mt-1 font-semibold">
                    {previousRun.breakdown.assignedCount} seated •{' '}
                    {previousRun.breakdown.overallScore}% score
                  </p>
                </div>
                <div className="rounded-xl border border-[#C5A059]/40 bg-[#FCF9F2] p-3">
                  <p className="text-[#8C6B2D]">Latest Run</p>
                  <p className="mt-1 font-semibold">
                    {latestRun.breakdown.assignedCount} seated •{' '}
                    {latestRun.breakdown.overallScore}% score
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[#737373]">
                Run optimization or simulate a last-minute RSVP to compare before-and-after changes.
              </p>
            )}

            {latestRun && latestRun.changedAssignments.length > 0 && (
              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-[#E8DFD0] p-3">
                <p className="font-semibold text-[#242424]">
                  Changed Assignments ({latestRun.changedAssignments.length})
                </p>
                {latestRun.changedAssignments.slice(0, 25).map((chg) => (
                  <div key={chg.guestId} className="flex items-center justify-between py-0.5 text-[#737373]">
                    <span>{chg.guestName}</span>
                    <span>
                      {chg.fromTableName ?? 'Unassigned'} →{' '}
                      <strong className="text-[#242424]">{chg.toTableName ?? 'Unassigned'}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edge-Case Test Scenarios (Isolated from default demo) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-[#8C6B2D]" />
            Isolated Constraint &amp; Capacity Test Scenarios
          </CardTitle>
          <CardDescription>
            Test edge-case behaviors separately from the baseline demonstration.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                loadScenario(sc.id);
                toast.success(`Loaded scenario: ${sc.label}`);
              }}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                activeScenario === sc.id
                  ? 'border-[#C5A059] bg-[#F5EEDB]/40'
                  : 'border-[#E8DFD0] bg-white hover:bg-[#FAF8F3]'
              }`}
            >
              <p className="font-heading text-xs font-semibold text-[#242424]">{sc.label}</p>
              <p className="mt-1 text-[11px] text-[#737373]">{sc.desc}</p>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Optimization History */}
      <Card>
        <CardHeader>
          <CardTitle>Optimization Run History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {backendMode ? (
            backendJobs.length === 0 ? (
              <p className="text-[#737373]">No server optimization jobs recorded yet for this event.</p>
            ) : (
              backendJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        job.status === 'COMPLETED'
                          ? 'success'
                          : job.status === 'FAILED' || job.status === 'INFEASIBLE'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {job.status}
                    </Badge>
                    <span className="font-semibold">{job.jobType}</span>
                    <span className="text-[#737373]">v{job.inputVersion}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[#737373] tabular-nums">
                    {job.completedAt && (
                      <span>{new Date(job.completedAt).toLocaleTimeString()}</span>
                    )}
                    <span>{new Date(job.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )
          ) : (
            history.map((run) => (
            <div
              key={run.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      run.status === 'Valid Plan'
                        ? 'success'
                        : run.status === 'Constraint Conflict'
                          ? 'destructive'
                          : 'warning'
                    }
                  >
                    {run.status}
                  </Badge>
                  <span className="font-semibold capitalize">{run.trigger.replace('_', ' ')}</span>
                </div>
                {run.warnings.map((w, i) => (
                  <p key={i} className="mt-1 flex items-center gap-1 text-[#B45309]">
                    <AlertTriangle className="h-3 w-3" /> {w}
                  </p>
                ))}
              </div>
              <div className="flex items-center gap-4 text-[#737373] tabular-nums">
                <span>
                  <Clock className="mr-1 inline h-3 w-3" />
                  {run.durationMs}ms
                </span>
                <span>Score: {run.breakdown.overallScore}%</span>
                <span>{new Date(run.timestamp).toLocaleTimeString()}</span>
              </div>
            </div>
          )))}
        </CardContent>
      </Card>
    </div>
  );
}
