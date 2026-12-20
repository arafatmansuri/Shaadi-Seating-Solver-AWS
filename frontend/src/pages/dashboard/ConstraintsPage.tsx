import * as React from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, Sliders, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { Progress } from '@/components/ui/primitives';
import { isBackendMode } from '@/config/env';
import { constraintsApi, eventsApi, seatingApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails } from '@/store/useBackendSync';
import { useCurrentEventBreakdown, EMPTY_LIST, useWeddingStore } from '@/store/useWeddingStore';

export function ConstraintsPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const conflicts = useWeddingStore((s) => s.conflictsByEvent[activeEventId] ?? EMPTY_LIST);
  const weights = useWeddingStore((s) => s.settings.weights);
  const addConflict = useWeddingStore((s) => s.addConflict);
  const deleteConflict = useWeddingStore((s) => s.deleteConflict);
  const updateWeights = useWeddingStore((s) => s.updateWeights);
  const runOptimization = useWeddingStore((s) => s.runOptimization);
  const breakdown = useCurrentEventBreakdown();
  const role = useActiveEventRole(activeEventId);
  const canManageConstraints = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;

  const [guestAId, setGuestAId] = React.useState(guests[0]?.id ?? '');
  const [guestBId, setGuestBId] = React.useState(guests[15]?.id ?? '');
  const [reason, setReason] = React.useState('');

  const guestsById = React.useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);

  const handleAddConflict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBackendMode()) {
      const res = addConflict(guestAId, guestBId, reason);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setReason('');
      toast.success('Mandatory separation conflict registered');
      return;
    }

    try {
      await constraintsApi.createSeparate(activeEventId, guestAId, guestBId, reason);
      await refreshBackendEventDetails(activeEventId);
      setReason('');
      toast.success('Mandatory separation conflict saved to server');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create conflict rule');
    }
  };

  const hardRules = [
    {
      name: 'Maximum Table Capacity',
      status: breakdown?.hardViolations.some((v) => v.type === 'max_capacity') ? 'Violated' : 'Satisfied',
      detail: 'No table may hold more guests than its configured capacity.',
    },
    {
      name: 'One Assignment Per Guest',
      status: 'Satisfied',
      detail: 'Assignments are uniquely keyed by guest ID.',
    },
    {
      name: 'Confirmed Guests Only',
      status: breakdown?.hardViolations.some((v) => v.type === 'confirmed_only') ? 'Violated' : 'Satisfied',
      detail: 'Pending and Declined guests cannot hold active table seats.',
    },
    {
      name: 'Wheelchair Accessibility',
      status: breakdown?.hardViolations.some((v) => v.type === 'wheelchair_access')
        ? 'Violated'
        : breakdown && breakdown.accessibleAccommodated < breakdown.accessibleRequired
          ? 'Unassigned'
          : 'Satisfied',
      detail: `${breakdown?.accessibleAccommodated ?? 0}/${breakdown?.accessibleRequired ?? 0} wheelchair guests seated at accessible bays.`,
    },
    {
      name: 'Mandatory Guest Separation',
      status: breakdown?.hardViolations.some((v) => v.type === 'mandatory_separation')
        ? 'Violated'
        : 'Satisfied',
      detail: `${conflicts.length} mandatory conflict pairs enforced.`,
    },
    {
      name: 'Locked Seating Assignments',
      status: 'Satisfied',
      detail: 'Locked seats and locked tables are preserved across solver runs.',
    },
  ];

  const weightFields: Array<{ key: keyof typeof weights; label: string }> = [
    { key: 'familyCohesion', label: 'Family Cohesion Weight' },
    { key: 'warmSeating', label: 'Elderly Warm Seating Weight' },
    { key: 'preferredCompanions', label: 'Preferred Companions Weight' },
    { key: 'vipPreferences', label: 'VIP Bay Placement Weight' },
    { key: 'seatingStability', label: 'Minimal Movement Stability Weight' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Seating Constraints</h1>
          <p className="text-sm text-[#737373]">
            Mandatory rules are strictly enforced and never downgraded to soft preferences.
          </p>
        </div>
        <Button
          disabled={!canManageConstraints}
          onClick={() => {
            if (!isBackendMode()) {
              const run = runOptimization('manual');
              toast.success(`Re-evaluated seating plan (${run.breakdown.overallScore}% soft score)`);
              return;
            }
            void eventsApi
              .updateWeights(activeEventId, weights)
              .then(() => seatingApi.runOptimization(activeEventId, 'INITIAL', false))
              .then(async () => {
                await refreshBackendEventDetails(activeEventId);
                toast.success('Saved weights and re-optimized seating plan on server');
              })
              .catch((err: unknown) =>
                toast.error(err instanceof Error ? err.message : 'Optimization failed'),
              );
          }}
        >
          Apply &amp; Re-Optimize
        </Button>
      </div>

      {/* Hard Constraints */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#DC5555]" />
                Hard Constraints (Mandatory)
              </CardTitle>
              <CardDescription>
                Every valid plan must satisfy all mandatory rules without silent overrides.
              </CardDescription>
            </div>
            <Badge variant={breakdown?.isHardValid ? 'success' : 'destructive'}>
              {breakdown?.isHardValid ? 'All Hard Rules Valid' : 'Action Required'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {hardRules.map((rule) => (
            <div
              key={rule.name}
              className="rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#242424]">{rule.name}</span>
                <Badge
                  variant={
                    rule.status === 'Satisfied'
                      ? 'success'
                      : rule.status === 'Unassigned'
                        ? 'warning'
                        : 'destructive'
                  }
                >
                  {rule.status}
                </Badge>
              </div>
              <p className="mt-1.5 text-[#737373]">{rule.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Soft Constraint Weights + Conflict Builder */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#8C6B2D]" />
              Soft Preference Priorities
            </CardTitle>
            <CardDescription>
              Adjust optimization weights; inapplicable categories are automatically normalized.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {weightFields.map((wf) => (
              <div key={wf.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor={`w-${wf.key}`}>{wf.label}</Label>
                  <span className="font-semibold tabular-nums text-[#8C6B2D]">
                    {weights[wf.key]}
                  </span>
                </div>
                <input
                  id={`w-${wf.key}`}
                  type="range"
                  min={0}
                  max={50}
                  value={weights[wf.key]}
                  onChange={(e) =>
                    updateWeights({ ...weights, [wf.key]: Number(e.target.value) })
                  }
                  className="w-full accent-[#C5A059]"
                />
              </div>
            ))}

            {breakdown && (
              <div className="space-y-2.5 border-t border-[#E8DFD0] pt-4">
                <p className="text-xs font-semibold text-[#242424]">Current Satisfaction</p>
                {breakdown.preferences.map((pref) => (
                  <div key={pref.category} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>{pref.label}</span>
                      <span className="tabular-nums text-[#737373]">
                        {pref.percentage === null
                          ? 'N/A'
                          : `${pref.satisfied}/${pref.total} (${pref.percentage}%)`}
                      </span>
                    </div>
                    <Progress value={pref.percentage ?? 100} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Mandatory Separation Conflicts ({conflicts.length})</CardTitle>
            <CardDescription>
              Create or manage interpersonal conflict pairs that must sit at different tables.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddConflict} className="space-y-3 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="cnf-a" className="text-xs">
                    Guest A
                  </Label>
                  <Select
                    id="cnf-a"
                    value={guestAId}
                    onChange={(e) => setGuestAId(e.target.value)}
                    className="h-9 text-xs"
                  >
                    {guests.slice(0, 120).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.fullName} ({g.familyName})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cnf-b" className="text-xs">
                    Guest B
                  </Label>
                  <Select
                    id="cnf-b"
                    value={guestBId}
                    onChange={(e) => setGuestBId(e.target.value)}
                    className="h-9 text-xs"
                  >
                    {guests.slice(0, 120).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.fullName} ({g.familyName})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason / planner note..."
                  className="h-9 text-xs"
                />
                <Button type="submit" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Add Conflict
                </Button>
              </div>
            </form>

            <div className="max-h-72 space-y-2 overflow-y-auto">
              {conflicts.map((c) => {
                const gA = guestsById.get(c.guestAId);
                const gB = guestsById.get(c.guestBId);
                const isViolated = breakdown?.hardViolations.some(
                  (v) =>
                    v.type === 'mandatory_separation' &&
                    v.guestIds.includes(c.guestAId) &&
                    v.guestIds.includes(c.guestBId),
                );
                return (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#E8DFD0] p-3 text-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold">
                          {gA?.fullName ?? c.guestAId} × {gB?.fullName ?? c.guestBId}
                        </span>
                        {isViolated ? (
                          <Badge variant="destructive">
                            <AlertTriangle className="h-3 w-3" /> Violated
                          </Badge>
                        ) : (
                          <Badge variant="success">
                            <CheckCircle2 className="h-3 w-3" /> Separated
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[#737373]">{c.reason}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Delete conflict"
                      onClick={() => {
                        if (!isBackendMode()) {
                          deleteConflict(c.id);
                          toast.success('Removed conflict rule');
                          return;
                        }
                        void constraintsApi
                          .remove(activeEventId, c.id)
                          .then(async () => {
                            await refreshBackendEventDetails(activeEventId);
                            toast.success('Removed conflict rule from server');
                          })
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'Delete failed'),
                          );
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC5555]" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
