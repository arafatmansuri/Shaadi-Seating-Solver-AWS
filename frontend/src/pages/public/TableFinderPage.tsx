import * as React from 'react';
import { Compass, MapPin, QrCode, Search, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { isBackendMode } from '@/config/env';
import { publicApi, type PublicLookupResult } from '@/services/api/awsServices';
import { EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';

export function TableFinderPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const events = useWeddingStore((s) => s.events);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);

  const backendMode = isBackendMode();
  const [codeInput, setCodeInput] = React.useState(backendMode ? '' : 'SS-2026-0001');
  const [searchedCode, setSearchedCode] = React.useState(backendMode ? '' : 'SS-2026-0001');
  const [remoteResult, setRemoteResult] = React.useState<PublicLookupResult | null>(null);
  const [remoteError, setRemoteError] = React.useState<string | null>(null);
  const [searching, setSearching] = React.useState(false);

  const activeEvent = events.find((e) => e.id === activeEventId);

  const handleBackendLookup = async (code: string) => {
    const clean = code.trim();
    if (!clean || !activeEventId) return;
    setSearching(true);
    setRemoteError(null);
    setRemoteResult(null);
    try {
      const result = await publicApi.lookupSeat(activeEventId, clean);
      setRemoteResult(result);
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setSearching(false);
    }
  };

  const matchedGuest = React.useMemo(() => {
    const clean = searchedCode.trim().toUpperCase();
    if (!clean) return null;
    return guests.find((g) => g.invitationCode.toUpperCase() === clean) ?? null;
  }, [guests, searchedCode]);

  const assignment = matchedGuest ? assignments[matchedGuest.id] : undefined;
  const table = assignment && venue ? venue.tables.find((t) => t.id === assignment.tableId) : undefined;

  const getDirections = () => {
    if (!table || !venue) return 'Please check with the hospitality desk at the main floral entrance.';
    const horizontal =
      table.x < venue.canvasWidth * 0.35
        ? 'to the left wing'
        : table.x > venue.canvasWidth * 0.65
          ? 'to the right wing'
          : 'along the center aisle';
    const vertical =
      table.y < venue.canvasHeight * 0.4
        ? 'near the Wedding Stage & Mandap'
        : table.y > venue.canvasHeight * 0.72
          ? 'near the Main Floral Entrance'
          : 'in the central pavilion';
    const accessNote = table.isAccessible ? ' Step-free wheelchair pathway access is available.' : '';
    const warmNote = table.isWarm ? ' Located in the heated warm zone.' : '';
    return `Proceed ${horizontal}, ${vertical}.${warmNote}${accessNote}`;
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:py-16">
      <div className="text-center">
        <Badge>Guest Table Finder</Badge>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#242424]">
          Find Your Table &amp; Seat
        </h1>
        <p className="mt-2 text-sm text-[#737373]">
          {activeEvent?.coupleTitle ?? 'ShaadiSync Celebration'} •{' '}
          {activeEvent?.venueName ?? 'Grand Pavilion'}
        </p>
      </div>

      <Card className="mt-7">
        <CardHeader>
          <CardTitle>Enter Synthetic Invitation Code</CardTitle>
          <CardDescription>
            Privacy-safe lookup: only your own seating details are displayed (try{' '}
            <button
              type="button"
              onClick={() => {
                setCodeInput('SS-2026-0001');
                setSearchedCode('SS-2026-0001');
              }}
              className="font-mono text-[#8C6B2D] underline"
            >
              SS-2026-0001
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={() => {
                setCodeInput('SS-2026-0025');
                setSearchedCode('SS-2026-0025');
              }}
              className="font-mono text-[#8C6B2D] underline"
            >
              SS-2026-0025
            </button>
            ).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchedCode(codeInput);
              if (backendMode) {
                void handleBackendLookup(codeInput);
              }
            }}
            className="flex gap-2"
          >
            <div className="flex-1">
              <Label htmlFor="invite-code" className="sr-only">
                Invitation code
              </Label>
              <Input
                id="invite-code"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="e.g. SS-2026-0001"
              />
            </div>
            <Button type="submit" disabled={searching}>
              <Search className="h-4 w-4" />
              {searching ? 'Finding...' : 'Find'}
            </Button>
          </form>

          {backendMode && remoteError && (
            <div className="mt-6 rounded-xl border border-[#DC5555]/30 bg-[#DC5555]/5 p-4 text-center text-sm text-[#DC5555]">
              {remoteError}
            </div>
          )}

          {backendMode && remoteResult && (
            <div className="mt-6 space-y-4 rounded-[14px] border border-[#C5A059]/40 bg-[#FAF8F3] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#8C6B2D]">
                    Welcome Guest
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-bold text-[#242424]">
                    {remoteResult.guestName}
                  </h2>
                  {remoteResult.familyName && (
                    <p className="text-xs text-[#737373]">{remoteResult.familyName}</p>
                  )}
                </div>
                <Badge variant={remoteResult.rsvpStatus === 'CONFIRMED' ? 'success' : 'warning'}>
                  {remoteResult.rsvpStatus}
                </Badge>
              </div>
              {remoteResult.seat ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5 text-center">
                    <p className="text-xs text-[#737373]">Assigned Table</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#242424]">
                      {remoteResult.seat.tableName}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5 text-center">
                    <p className="text-xs text-[#737373]">Seat Number</p>
                    <p className="mt-1 font-heading text-2xl font-bold text-[#C5A059] tabular-nums">
                      Seat #{remoteResult.seat.seatNumber}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E8DFD0] bg-white p-4 text-sm text-[#737373]">
                  <MapPin className="mb-1 inline h-4 w-4 text-[#D97706]" /> Your seating plan has
                  not been published yet. Please check back later.
                </div>
              )}
            </div>
          )}

          {!backendMode && (matchedGuest ? (
            <div className="mt-6 space-y-4 rounded-[14px] border border-[#C5A059]/40 bg-[#FAF8F3] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#8C6B2D]">
                    Welcome Guest
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-bold text-[#242424]">
                    {matchedGuest.fullName}
                  </h2>
                  <p className="text-xs text-[#737373]">{matchedGuest.familyName}</p>
                </div>
                <Badge variant={matchedGuest.rsvpStatus === 'Confirmed' ? 'success' : 'warning'}>
                  {matchedGuest.rsvpStatus}
                </Badge>
              </div>

              {table && assignment ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5 text-center">
                      <p className="text-xs text-[#737373]">Assigned Table</p>
                      <p className="mt-1 font-heading text-2xl font-bold text-[#242424]">
                        {table.name}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E8DFD0] bg-white p-3.5 text-center">
                      <p className="text-xs text-[#737373]">Seat Number</p>
                      <p className="mt-1 font-heading text-2xl font-bold text-[#C5A059] tabular-nums">
                        Seat #{assignment.seatNumber}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-[#E8DFD0] bg-white p-3.5 text-sm">
                    <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B2D]" />
                    <div>
                      <p className="font-medium text-[#242424]">Venue Directions</p>
                      <p className="mt-0.5 text-xs text-[#737373]">{getDirections()}</p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-[#E8DFD0] bg-white p-4 text-sm text-[#737373]">
                  <MapPin className="mb-1 inline h-4 w-4 text-[#D97706]" /> Seating assignment is
                  currently pending confirmation. Please visit the reception desk.
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-dashed border-[#D8CEBC] bg-white px-4 py-3 text-xs text-[#737373]">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-[#242424]" />
                  <span>Simulated QR Pass • {matchedGuest.invitationCode}</span>
                </div>
                <Sparkles className="h-4 w-4 text-[#C5A059]" />
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-5 text-center text-sm text-[#737373]">
              No invitation matched code <strong>{searchedCode}</strong>. Check your synthetic code
              (range <code>SS-2026-0001</code> to <code>SS-2026-0400</code>).
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
