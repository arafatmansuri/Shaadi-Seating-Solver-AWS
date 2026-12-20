import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/primitives';
import { isBackendMode } from '@/config/env';
import { guestsApi } from '@/services/api/awsServices';
import { refreshBackendEventDetails } from '@/store/useBackendSync';
import { EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';

export function CheckInPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const toggleCheckIn = useWeddingStore((s) => s.toggleCheckIn);

  const [search, setSearch] = React.useState('');

  const tablesById = React.useMemo(
    () => new Map((venue?.tables ?? []).map((t) => [t.id, t])),
    [venue],
  );

  const confirmedGuests = guests.filter((g) => g.rsvpStatus === 'Confirmed');
  const checkedInCount = confirmedGuests.filter((g) => g.checkedIn).length;
  const progressPct =
    confirmedGuests.length > 0 ? Math.round((checkedInCount / confirmedGuests.length) * 100) : 0;

  const filtered = confirmedGuests.filter((g) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      g.fullName.toLowerCase().includes(q) ||
      g.familyName.toLowerCase().includes(q) ||
      g.invitationCode.toLowerCase().includes(q)
    );
  });

  const recentArrivals = confirmedGuests
    .filter((g) => g.checkedIn && g.checkedInAt)
    .sort((a, b) => (b.checkedInAt ?? '').localeCompare(a.checkedInAt ?? ''))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Guest Check-In Desk</h1>
          <p className="text-sm text-[#737373]">
            Tablet-friendly arrival management for reception hosts and hospitality staff.
          </p>
        </div>
        <Link to="/table-finder">
          <Button variant="outline" size="sm">
            <ExternalLink className="h-3.5 w-3.5" />
            Open Guest Table Finder
          </Button>
        </Link>
      </div>

      {/* Progress */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-heading font-semibold">Arrival Progress</span>
            <span className="font-semibold text-[#16835D] tabular-nums">
              {checkedInCount} / {confirmedGuests.length} Checked In ({progressPct}%)
            </span>
          </div>
          <Progress value={progressPct} className="mt-3 h-3" indicatorClassName="bg-[#16835D]" />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Confirmed Guest Roster</CardTitle>
                <CardDescription>Search by name, family, or invitation code</CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737373]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or SS-2026-0001..."
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="max-h-[540px] space-y-2.5 overflow-y-auto">
            {filtered.slice(0, 60).map((g) => {
              const assign = assignments[g.id];
              const tbl = assign ? tablesById.get(assign.tableId) : undefined;
              return (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#242424]">{g.fullName}</span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {g.invitationCode}
                      </Badge>
                      {g.checkedIn && <Badge variant="success">Arrived</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-[#737373]">
                      {g.familyName} •{' '}
                      {tbl ? (
                        <strong className="text-[#8C6B2D]">
                          {tbl.name}, Seat #{assign.seatNumber}
                        </strong>
                      ) : (
                        'Unassigned'
                      )}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant={g.checkedIn ? 'outline' : 'success'}
                    onClick={() => {
                      if (!isBackendMode()) {
                        toggleCheckIn(g.id);
                        toast.success(
                          g.checkedIn
                            ? `Undid check-in for ${g.fullName}`
                            : `Checked in ${g.fullName}`,
                        );
                        return;
                      }
                      void guestsApi
                        .toggleCheckIn(activeEventId, g.id, !g.checkedIn)
                        .then(async () => {
                          await refreshBackendEventDetails(activeEventId);
                          toast.success(
                            g.checkedIn
                              ? `Undid check-in for ${g.fullName}`
                              : `Checked in ${g.fullName}`,
                          );
                        })
                        .catch((err: unknown) =>
                          toast.error(err instanceof Error ? err.message : 'Check-in update failed'),
                        );
                    }}
                  >
                    {g.checkedIn ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Undo Check-in
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        Check In
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Recent Arrivals</CardTitle>
            <CardDescription>Latest guests checked in at reception</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {recentArrivals.length === 0 ? (
              <p className="rounded-xl bg-[#FAF8F3] p-4 text-[#737373]">
                No guests checked in yet. Use the Check In buttons to record arrivals.
              </p>
            ) : (
              recentArrivals.map((g) => {
                const assign = assignments[g.id];
                const tbl = assign ? tablesById.get(assign.tableId) : undefined;
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3"
                  >
                    <div>
                      <p className="font-semibold text-[#242424]">{g.fullName}</p>
                      <p className="text-[#737373]">
                        {tbl?.name ?? 'Unassigned'} • Seat #{assign?.seatNumber ?? '—'}
                      </p>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-[#16835D]" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
