import * as React from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Mail,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/StatusFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import { isBackendMode } from '@/config/env';
import { guestsApi, seatingApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails, useBackendPlanStore } from '@/store/useBackendSync';
import { EMPTY_LIST, useWeddingStore } from '@/store/useWeddingStore';
import { exportGuestsToCsv } from '@/utils/exportHelpers';
import type { Guest } from '@/types';

export function RsvpPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const events = useWeddingStore((s) => s.events);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const activities = useWeddingStore((s) => s.activitiesByEvent[activeEventId] ?? EMPTY_LIST);
  const pendingProposal = useWeddingStore((s) => s.pendingProposal);

  const updateGuest = useWeddingStore((s) => s.updateGuest);
  const updateFamilyRsvp = useWeddingStore((s) => s.updateFamilyRsvp);
  const simulateLastMinuteRsvp = useWeddingStore((s) => s.simulateLastMinuteRsvp);
  const acceptProposal = useWeddingStore((s) => s.acceptProposal);
  const rejectProposal = useWeddingStore((s) => s.rejectProposal);
  const resetDemoData = useWeddingStore((s) => s.resetDemoData);
  const role = useActiveEventRole(activeEventId);
  const canEditRsvp = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'Confirmed' | 'Pending' | 'Declined'>('ALL');
  const [reminderGuest, setReminderGuest] = React.useState<Guest | null>(null);
  const [resetConfirm, setResetConfirm] = React.useState(false);

  const activeEvent = events.find((e) => e.id === activeEventId);

  const totalInvited = guests.length;
  const confirmed = guests.filter((g) => g.rsvpStatus === 'Confirmed').length;
  const pending = guests.filter((g) => g.rsvpStatus === 'Pending').length;
  const declined = guests.filter((g) => g.rsvpStatus === 'Declined').length;
  const confirmationRate = totalInvited > 0 ? Math.round((confirmed / totalInvited) * 100) : 0;

  const filteredGuests = guests.filter((g) => {
    if (statusFilter !== 'ALL' && g.rsvpStatus !== statusFilter) return false;
    if (
      search.trim() &&
      !g.fullName.toLowerCase().includes(search.toLowerCase()) &&
      !g.familyName.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleSimulateRsvp = () => {
    if (!isBackendMode()) {
      const proposal = simulateLastMinuteRsvp();
      if (!proposal) {
        toast.info('No pending guests remain. Use Reset Demonstration to replay the 6-guest simulation.');
        return;
      }
      toast.success('6 pending family guests confirmed! Review the reoptimization proposal below.');
      return;
    }
    void seatingApi
      .runOptimization(activeEventId, 'REOPTIMIZATION', true)
      .then(async () => {
        await refreshBackendEventDetails(activeEventId);
        toast.success('Minimal-disruption reoptimization completed on server');
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : 'Reoptimization failed'),
      );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">RSVP Management</h1>
          <p className="text-sm text-[#737373]">
            Track confirmations, update entire families, and run the live last-minute RSVP
            reoptimization scenario.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => exportGuestsToCsv(guests)}>
            <Download className="h-3.5 w-3.5" />
            Export RSVP CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setResetConfirm(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demonstration
          </Button>
          <Button onClick={handleSimulateRsvp} disabled={pending === 0 || !canEditRsvp}>
            <Sparkles className="h-4 w-4" />
            Simulate Last-Minute RSVP
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#737373]">Total Invited</p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums">{totalInvited}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#737373]">Confirmed</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[#16835D] tabular-nums">
              {confirmed}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#737373]">Pending</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[#D97706] tabular-nums">
              {pending}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#737373]">Declined</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[#DC5555] tabular-nums">
              {declined}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[#737373]">Confirmation Rate</p>
            <p className="mt-1 font-heading text-2xl font-bold text-[#8C6B2D] tabular-nums">
              {confirmationRate}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Reoptimization Proposal Review Banner */}
      {pendingProposal && (
        <Card className="border-[#C5A059] bg-[#FCF9F2] shadow-elevated">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge>Reoptimization Proposal Ready</Badge>
                <CardTitle className="mt-2">Review Proposed Seating Changes</CardTitle>
                <CardDescription>{pendingProposal.description}</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!isBackendMode()) {
                      rejectProposal();
                      toast.info('Rejected seating proposal; active seating plan unchanged.');
                      return;
                    }
                    const planId = useBackendPlanStore.getState().activePlanId;
                    const planStatus = useBackendPlanStore.getState().activePlanStatus;
                    if (!planId || planStatus !== 'DRAFT') {
                      rejectProposal();
                      toast.info('Proposal dismissed.');
                      return;
                    }
                    void seatingApi
                      .archivePlan(activeEventId, planId)
                      .then(async () => {
                        rejectProposal();
                        await refreshBackendEventDetails(activeEventId);
                        toast.info('Rejected and archived draft proposal on server.');
                      })
                      .catch((err: unknown) =>
                        toast.error(err instanceof Error ? err.message : 'Reject failed'),
                      );
                  }}
                >
                  Reject Proposal
                </Button>
                <Button
                  variant="success"
                  onClick={() => {
                    if (!isBackendMode()) {
                      acceptProposal();
                      toast.success('Applied new seating plan to floor plan!');
                      return;
                    }
                    const planId = useBackendPlanStore.getState().activePlanId;
                    if (!planId) {
                      toast.error('No draft seating plan available to approve.');
                      return;
                    }
                    void seatingApi
                      .approvePlan(activeEventId, planId)
                      .then(async () => {
                        rejectProposal();
                        await refreshBackendEventDetails(activeEventId);
                        toast.success('Approved and applied reoptimization plan on server!');
                      })
                      .catch((err: unknown) =>
                        toast.error(err instanceof Error ? err.message : 'Approval failed'),
                      );
                  }}
                >
                  Accept &amp; Apply Plan
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
              <p className="font-semibold text-[#242424]">
                Newly Seated ({pendingProposal.newlySeatedGuests.length})
              </p>
              <ul className="mt-2 space-y-1 text-[#737373]">
                {pendingProposal.newlySeatedGuests.map((name) => (
                  <li key={name}>• {name}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
              <p className="font-semibold text-[#242424]">
                Existing Guests Moved ({pendingProposal.movedGuests.length})
              </p>
              {pendingProposal.movedGuests.length === 0 ? (
                <p className="mt-2 text-[#16835D]">
                  Zero existing guests moved — all new guests fit into open seats.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-[#737373]">
                  {pendingProposal.movedGuests.map((m) => (
                    <li key={m.guestId}>
                      • {m.guestName}: {m.fromTableName} → {m.toTableName}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5">
              <p className="font-semibold text-[#242424]">Preference Summary</p>
              <p className="mt-1 text-[#737373]">
                Soft Score: <strong>{pendingProposal.proposedRun.breakdown.overallScore}%</strong> •
                Hard Violations:{' '}
                <strong>{pendingProposal.proposedRun.breakdown.hardViolations.length}</strong>
              </p>
              {pendingProposal.unsatisfiedPreferences.length > 0 && (
                <ul className="mt-2 space-y-1 text-[#737373]">
                  {pendingProposal.unsatisfiedPreferences.map((u) => (
                    <li key={u}>• {u}</li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Family Quick RSVP + Guest RSVP Table */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#8C6B2D]" />
              Family Group RSVP Controls
            </CardTitle>
            <CardDescription>Update an entire family&apos;s RSVP status at once</CardDescription>
          </CardHeader>
          <CardContent className="max-h-96 space-y-2 overflow-y-auto">
            {families.map((fam) => {
              const members = guests.filter((g) => g.familyId === fam.id);
              const famPending = members.filter((g) => g.rsvpStatus === 'Pending').length;
              return (
                <div
                  key={fam.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#242424]">{fam.name}</p>
                    <p className="text-[11px] text-[#737373]">
                      {members.length} members {famPending > 0 ? `• ${famPending} pending` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => {
                        if (!isBackendMode()) {
                          updateFamilyRsvp(fam.id, 'Confirmed');
                          toast.success(`Confirmed all members of ${fam.name}`);
                          return;
                        }
                        const memberIds = members.map((m) => m.id);
                        if (memberIds.length === 0) return;
                        void guestsApi
                          .bulkRsvp(activeEventId, memberIds, 'Confirmed')
                          .then(async () => {
                            await refreshBackendEventDetails(activeEventId);
                            toast.success(`Confirmed all members of ${fam.name}`);
                          })
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'RSVP update failed'),
                          );
                      }}
                    >
                      Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px] text-[#DC5555]"
                      onClick={() => {
                        if (!isBackendMode()) {
                          updateFamilyRsvp(fam.id, 'Declined');
                          toast.info(`Marked ${fam.name} as Declined`);
                          return;
                        }
                        const memberIds = members.map((m) => m.id);
                        if (memberIds.length === 0) return;
                        void guestsApi
                          .bulkRsvp(activeEventId, memberIds, 'Declined')
                          .then(async () => {
                            await refreshBackendEventDetails(activeEventId);
                            toast.info(`Marked ${fam.name} as Declined`);
                          })
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'RSVP update failed'),
                          );
                      }}
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Guest RSVP Directory</CardTitle>
                <CardDescription>Filter by Pending to inspect the 6-member family</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#737373]" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search guest or family..."
                    className="h-8 w-44 pl-8 text-xs"
                  />
                </div>
                <Select
                  aria-label="Filter RSVP status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="h-8 w-32 text-xs"
                >
                  <option value="ALL">All ({totalInvited})</option>
                  <option value="Pending">Pending ({pending})</option>
                  <option value="Confirmed">Confirmed ({confirmed})</option>
                  <option value="Declined">Declined ({declined})</option>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#E8DFD0]">
              {filteredGuests.slice(0, 60).map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#242424]">{g.fullName}</p>
                    <p className="text-[11px] text-[#737373]">
                      {g.familyName} • {g.ageCategory}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={
                        g.rsvpStatus === 'Confirmed'
                          ? 'success'
                          : g.rsvpStatus === 'Pending'
                            ? 'warning'
                            : 'destructive'
                      }
                    >
                      {g.rsvpStatus}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      aria-label={`Confirm ${g.fullName}`}
                      onClick={() => {
                        if (!isBackendMode()) {
                          updateGuest(g.id, { rsvpStatus: 'Confirmed' });
                          return;
                        }
                        void guestsApi
                          .update(activeEventId, g.id, { rsvpStatus: 'Confirmed' })
                          .then(() => refreshBackendEventDetails(activeEventId))
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'RSVP update failed'),
                          );
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16835D]" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      aria-label={`Set ${g.fullName} pending`}
                      onClick={() => updateGuest(g.id, { rsvpStatus: 'Pending' })}
                    >
                      <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      aria-label={`Decline ${g.fullName}`}
                      onClick={() => updateGuest(g.id, { rsvpStatus: 'Declined' })}
                    >
                      <XCircle className="h-3.5 w-3.5 text-[#DC5555]" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setReminderGuest(g)}
                    >
                      <Mail className="h-3 w-3" />
                      Reminder
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent RSVP activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent RSVP Activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {activities
            .filter((a) => a.type === 'rsvp')
            .slice(0, 5)
            .map((act) => (
              <div key={act.id} className="rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-3.5 py-2.5">
                <p className="font-semibold">{act.title}</p>
                <p className="text-[#737373]">{act.description}</p>
              </div>
            ))}
        </CardContent>
      </Card>

      {/* Reminder Preview Dialog */}
      <Dialog open={Boolean(reminderGuest)} onOpenChange={() => setReminderGuest(null)}>
        <DialogHeader>
          <DialogTitle>RSVP Reminder Message Preview</DialogTitle>
          <DialogDescription>
            Simulated message template for {reminderGuest?.fullName} (no SMS/email is sent in demo mode).
          </DialogDescription>
        </DialogHeader>
        {reminderGuest && (
          <div className="rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-4 text-sm leading-relaxed">
            Namaste {reminderGuest.fullName}, we warmly await your presence at{' '}
            <strong>{activeEvent?.name}</strong> ({activeEvent?.coupleTitle}) on{' '}
            {activeEvent?.date}. Your synthetic invitation code is{' '}
            <code className="font-mono font-semibold text-[#8C6B2D]">
              {reminderGuest.invitationCode}
            </code>
            . Please confirm your attendance so we can reserve your family&apos;s seating.
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={resetConfirm}
        onOpenChange={setResetConfirm}
        title="Reset Demonstration Dataset?"
        description="Restore all 400 guests (394 confirmed + 6 pending Deshmukh family), 40 tables, and baseline optimization?"
        confirmLabel="Reset Demo"
        destructive
        onConfirm={() => {
          resetDemoData();
          toast.success('Reset demonstration to 394 confirmed + 6 pending guests');
        }}
      />
    </div>
  );
}
