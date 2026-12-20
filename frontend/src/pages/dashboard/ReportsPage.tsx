import * as React from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCurrentEventBreakdown, EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import {
  exportEventSummaryPdf,
  exportGuestsToCsv,
  exportSeatingPlanPdf,
  exportSeatingToCsv,
} from '@/utils/exportHelpers';

export function ReportsPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const events = useWeddingStore((s) => s.events);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const breakdown = useCurrentEventBreakdown();

  const [printableOpen, setPrintableOpen] = React.useState(false);

  const activeEvent = events.find((e) => e.id === activeEventId);
  if (!venue || !activeEvent || !breakdown) return null;

  const confirmed = guests.filter((g) => g.rsvpStatus === 'Confirmed').length;
  const pending = guests.filter((g) => g.rsvpStatus === 'Pending').length;
  const declined = guests.filter((g) => g.rsvpStatus === 'Declined').length;
  const checkedIn = guests.filter((g) => g.checkedIn).length;
  const totalSeats = venue.tables.reduce((sum, t) => sum + t.capacity, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Reports &amp; Analytics</h1>
          <p className="text-sm text-[#737373]">
            Live operational reports reflecting current seating, RSVP, accessibility, and check-in
            state.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => exportGuestsToCsv(guests)}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Guests CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportSeatingToCsv(guests, venue, assignments)}
          >
            <Download className="h-3.5 w-3.5" />
            Export Seating CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPrintableOpen(true)}>
            <Printer className="h-3.5 w-3.5" />
            Printable Table List
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportSeatingPlanPdf(activeEvent, guests, venue, assignments);
              toast.success('Downloaded Seating Plan PDF');
            }}
          >
            <FileText className="h-3.5 w-3.5" />
            Seating PDF
          </Button>
          <Button
            size="sm"
            onClick={() => {
              exportEventSummaryPdf(activeEvent, guests, venue, breakdown);
              toast.success('Downloaded Executive Event Summary PDF');
            }}
          >
            <FileText className="h-3.5 w-3.5" />
            Event Summary PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Guest &amp; RSVP Summary</CardTitle>
            <CardDescription>{activeEvent.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#737373]">Total Invited</span>
              <strong>{guests.length}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#737373]">Confirmed</span>
              <strong className="text-[#16835D]">{confirmed}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#737373]">Pending</span>
              <strong className="text-[#D97706]">{pending}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#737373]">Declined</span>
              <strong className="text-[#DC5555]">{declined}</strong>
            </div>
            <div className="flex justify-between border-t border-[#E8DFD0] pt-2">
              <span className="text-[#737373]">Checked In</span>
              <strong>{checkedIn}</strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accessibility &amp; Winter Comfort</CardTitle>
            <CardDescription>Physical venue accommodations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#737373]">Wheelchair Seated</span>
              <strong>
                {breakdown.accessibleAccommodated} / {breakdown.accessibleRequired}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#737373]">Warm Zone Satisfied</span>
              <strong>
                {breakdown.warmSatisfied} / {breakdown.warmPreferred}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#737373]">Families Together</span>
              <strong>
                {breakdown.familiesTogetherCount} / {breakdown.totalFamiliesWithMultipleConfirmed}
              </strong>
            </div>
            <div className="flex justify-between border-t border-[#E8DFD0] pt-2">
              <span className="text-[#737373]">Seat Utilization</span>
              <strong>
                {breakdown.assignedCount} / {totalSeats}
              </strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Constraint Satisfaction Report</CardTitle>
            <CardDescription>Hard validity &amp; soft score</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#737373]">Mandatory Rules</span>
              <Badge variant={breakdown.isHardValid ? 'success' : 'destructive'}>
                {breakdown.isHardValid ? 'Valid (0 Violations)' : `${breakdown.hardViolations.length} Violations`}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#737373]">Preference Score</span>
              <strong className="tabular-nums text-[#8C6B2D]">{breakdown.overallScore}%</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#737373]">Family Groups Tracked</span>
              <strong className="tabular-nums">{families.length}</strong>
            </div>
            <p className="pt-2 text-xs text-[#737373]">
              Guest-facing PDF and printable rosters automatically exclude private conflict notes.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Table-wise Occupancy Summary */}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Table-Wise Occupancy &amp; Guest Roster</CardTitle>
          <CardDescription>Live seat distribution across all {venue.tables.length} tables</CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E8DFD0] bg-[#FAF8F3] uppercase text-[#737373]">
              <tr>
                <th className="px-4 py-2.5">Table</th>
                <th className="px-4 py-2.5">Zone</th>
                <th className="px-4 py-2.5">Occupancy</th>
                <th className="px-4 py-2.5">Seated Guests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD0]">
              {venue.tables.map((tbl) => {
                const seated = guests.filter((g) => assignments[g.id]?.tableId === tbl.id);
                return (
                  <tr key={tbl.id}>
                    <td className="px-4 py-2.5 font-semibold">{tbl.name}</td>
                    <td className="px-4 py-2.5 capitalize">{tbl.zone}</td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {seated.length}/{tbl.capacity}
                    </td>
                    <td className="px-4 py-2.5 text-[#737373]">
                      {seated.length > 0
                        ? seated.map((g) => g.fullName).join(', ')
                        : 'No guests assigned'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Printable Table-Wise Modal */}
      <Dialog open={printableOpen} onOpenChange={setPrintableOpen}>
        <DialogHeader>
          <DialogTitle>Printable Table-Wise Guest List</DialogTitle>
          <DialogDescription>
            Guest-safe layout excluding private conflict notes.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-96 space-y-3 overflow-y-auto text-xs">
          {venue.tables.map((tbl) => {
            const seated = guests.filter((g) => assignments[g.id]?.tableId === tbl.id);
            return (
              <div key={tbl.id} className="rounded-xl border border-[#E8DFD0] p-3">
                <p className="font-semibold">
                  {tbl.name} ({seated.length}/{tbl.capacity})
                </p>
                <p className="mt-1 text-[#737373]">
                  {seated.map((g) => `${g.fullName} (${g.familyName})`).join(' • ') || 'Empty'}
                </p>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setPrintableOpen(false)}>
            Close
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Roster
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
