import * as React from 'react';
import {
  Accessibility,
  AlertTriangle,
  ArrowLeftRight,
  Download,
  Flame,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { VenueCanvas } from '@/components/seating/VenueCanvas';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useCurrentEventBreakdown, EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import { isBackendMode } from '@/config/env';
import { seatingApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails, useBackendPlanStore } from '@/store/useBackendSync';
import { exportSeatingPlanPdf, exportSeatingToCsv } from '@/utils/exportHelpers';

export function SeatingPlannerPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const events = useWeddingStore((s) => s.events);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const undoStack = useWeddingStore((s) => s.undoStack[activeEventId] ?? EMPTY_LIST);
  const redoStack = useWeddingStore((s) => s.redoStack[activeEventId] ?? EMPTY_LIST);

  const runOptimization = useWeddingStore((s) => s.runOptimization);
  const assignGuestToTable = useWeddingStore((s) => s.assignGuestToTable);
  const swapGuests = useWeddingStore((s) => s.swapGuests);
  const unassignGuest = useWeddingStore((s) => s.unassignGuest);
  const toggleGuestLock = useWeddingStore((s) => s.toggleGuestLock);
  const toggleTableLock = useWeddingStore((s) => s.toggleTableLock);
  const updateVenueTable = useWeddingStore((s) => s.updateVenueTable);
  const undoSeating = useWeddingStore((s) => s.undoSeating);
  const redoSeating = useWeddingStore((s) => s.redoSeating);

  const breakdown = useCurrentEventBreakdown();
  const role = useActiveEventRole(activeEventId);
  const canEditSeating = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;
  const activeEvent = events.find((e) => e.id === activeEventId);

  const [selectedTableId, setSelectedTableId] = React.useState<string | null>(
    venue?.tables[0]?.id ?? null,
  );
  const [leftSearch, setLeftSearch] = React.useState('');
  const [leftFilter, setLeftFilter] = React.useState<'ALL' | 'WHEELCHAIR' | 'WARM' | 'VIP'>('ALL');
  const [familyFilter, setFamilyFilter] = React.useState('ALL');
  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const [moveTablesMode, setMoveTablesMode] = React.useState(false);
  const [accessibleTableMode, setAccessibleTableMode] = React.useState(false);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [swapSourceId, setSwapSourceId] = React.useState<string | null>(null);

  const [scale, setScale] = React.useState(0.62);
  const [stagePos, setStagePos] = React.useState({ x: 16, y: 14 });
  const workspaceRef = React.useRef<HTMLDivElement | null>(null);

  const guestsById = React.useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);

  const unassignedConfirmed = React.useMemo(() => {
    return guests.filter((g) => {
      if (g.rsvpStatus !== 'Confirmed' || assignments[g.id]) return false;
      if (leftSearch.trim() && !g.fullName.toLowerCase().includes(leftSearch.toLowerCase())) {
        return false;
      }
      if (familyFilter !== 'ALL' && g.familyId !== familyFilter) return false;
      if (leftFilter === 'WHEELCHAIR' && !g.wheelchairRequired) return false;
      if (leftFilter === 'WARM' && !g.warmSeatingPreferred) return false;
      if (leftFilter === 'VIP' && !g.isVip) return false;
      return true;
    });
  }, [guests, assignments, leftSearch, familyFilter, leftFilter]);

  const selectedTable = venue?.tables.find((t) => t.id === selectedTableId) ?? venue?.tables[0];

  const selectedTableOccupants = React.useMemo(() => {
    if (!selectedTable) return [];
    return Object.values(assignments)
      .filter((a) => a.tableId === selectedTable.id)
      .sort((a, b) => a.seatNumber - b.seatNumber)
      .map((a) => ({ assignment: a, guest: guestsById.get(a.guestId) }))
      .filter((item): item is { assignment: typeof item.assignment; guest: NonNullable<typeof item.guest> } =>
        Boolean(item.guest),
      );
  }, [selectedTable, assignments, guestsById]);

  const handleAssignGuest = (guestId: string, tableId: string) => {
    if (!canEditSeating) {
      toast.error('Only ADMIN or HOST members can modify seating assignments.');
      return;
    }
    if (!isBackendMode()) {
      const res = assignGuestToTable(guestId, tableId);
      if (!res.ok) {
        toast.error(res.reason ?? 'Move violates mandatory constraints.');
      } else {
        const g = guestsById.get(guestId);
        const t = venue?.tables.find((tb) => tb.id === tableId);
        toast.success(`Assigned ${g?.fullName ?? 'guest'} to ${t?.name ?? 'table'}`);
      }
      return;
    }

    const planId = useBackendPlanStore.getState().activePlanId;
    if (!planId) {
      toast.error('Run optimization first to create a draft seating plan.');
      return;
    }
    void seatingApi
      .assignSeat(activeEventId, planId, guestId, tableId)
      .then(async () => {
        await refreshBackendEventDetails(activeEventId);
        const g = guestsById.get(guestId);
        const t = venue?.tables.find((tb) => tb.id === tableId);
        toast.success(`Assigned ${g?.fullName ?? 'guest'} to ${t?.name ?? 'table'}`);
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : 'Failed to assign guest'),
      );
  };

  const handleSwapAction = (targetGuestId: string) => {
    if (!swapSourceId) {
      setSwapSourceId(targetGuestId);
      toast.info(`Select another seated guest to swap with ${guestsById.get(targetGuestId)?.fullName}`);
      return;
    }
    if (swapSourceId === targetGuestId) {
      setSwapSourceId(null);
      return;
    }
    if (!isBackendMode()) {
      const res = swapGuests(swapSourceId, targetGuestId);
      if (!res.ok) {
        toast.error(res.reason ?? 'Swap rejected due to mandatory constraint.');
      } else {
        toast.success('Swapped guest seats successfully');
      }
      setSwapSourceId(null);
      return;
    }

    const planId = useBackendPlanStore.getState().activePlanId;
    if (!planId) {
      toast.error('No active draft seating plan found.');
      setSwapSourceId(null);
      return;
    }
    const sourceId = swapSourceId;
    setSwapSourceId(null);
    void seatingApi
      .swapSeats(activeEventId, planId, sourceId, targetGuestId)
      .then(async () => {
        await refreshBackendEventDetails(activeEventId);
        toast.success('Swapped guest seats successfully');
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : 'Swap rejected'),
      );
  };

  const handleLockAllAssigned = () => {
    if (!canEditSeating) {
      toast.error('Only ADMIN or HOST members can lock seating assignments.');
      return;
    }
    const unlocked = Object.values(assignments).filter((a) => !a.locked);
    if (unlocked.length === 0) {
      toast.info('All assigned guests are already locked.');
      return;
    }
    if (!isBackendMode()) {
      for (const a of unlocked) toggleGuestLock(a.guestId);
      toast.success(`Locked ${unlocked.length} seat assignment(s)`);
      return;
    }
    const planId = useBackendPlanStore.getState().activePlanId;
    if (!planId) {
      toast.error('No active draft seating plan found.');
      return;
    }
    void Promise.all(
      unlocked.map((a) =>
        seatingApi.assignSeat(activeEventId, planId, a.guestId, a.tableId, true),
      ),
    )
      .then(async () => {
        await refreshBackendEventDetails(activeEventId);
        toast.success(`Locked ${unlocked.length} seat assignment(s) on server`);
      })
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : 'Failed to lock assignments'),
      );
  };

  const handleFitScreen = () => {
    setScale(0.58);
    setStagePos({ x: 16, y: 12 });
  };

  const handleResetView = () => {
    setScale(0.68);
    setStagePos({ x: 0, y: 0 });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && workspaceRef.current) {
      void workspaceRef.current.requestFullscreen?.();
      setFullscreen(true);
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.();
      setFullscreen(false);
    } else {
      setFullscreen((f) => !f);
    }
  };

  if (!venue) return null;

  return (
    <div ref={workspaceRef} className="space-y-4 bg-[#FAF8F3]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E8DFD0] bg-white p-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              const run = runOptimization('manual', false);
              toast.success(
                `Generated plan: ${run.breakdown.assignedCount} seated (${run.durationMs}ms)`,
              );
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate Seating Plan
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const run = runOptimization('reoptimize', true);
              toast.success(
                `Reoptimized preserving existing seats: ${run.breakdown.movedCount} moved`,
              );
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reoptimize
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={undoStack.length === 0}
            onClick={undoSeating}
            aria-label="Undo seating change"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={redoStack.length === 0}
            onClick={redoSeating}
            aria-label="Redo seating change"
          >
            <Redo2 className="h-3.5 w-3.5" />
            Redo
          </Button>
          <Button
            size="sm"
            variant={moveTablesMode ? 'charcoal' : 'outline'}
            onClick={() => setMoveTablesMode((m) => !m)}
          >
            <Move className="h-3.5 w-3.5" />
            {moveTablesMode ? 'Editing Tables' : 'Move Tables'}
          </Button>
          <Button
            size="sm"
            variant={accessibleTableMode ? 'charcoal' : 'outline'}
            onClick={() => setAccessibleTableMode((m) => !m)}
          >
            <Table2 className="h-3.5 w-3.5" />
            {accessibleTableMode ? 'Canvas View' : 'Table Grid View'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            aria-label="Zoom out"
            onClick={() => setScale((s) => Math.max(0.35, +(s - 0.1).toFixed(2)))}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            aria-label="Zoom in"
            onClick={() => setScale((s) => Math.min(1.5, +(s + 0.1).toFixed(2)))}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={handleFitScreen}>
            Fit to Screen
          </Button>
          <Button size="sm" variant="outline" onClick={handleResetView}>
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={toggleFullscreen} aria-label="Fullscreen">
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
          <Button size="sm" variant="outline" onClick={handleLockAllAssigned}>
            <Lock className="h-3.5 w-3.5" />
            Lock Assignments
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (activeEvent) exportSeatingPlanPdf(activeEvent, guests, venue, assignments);
              exportSeatingToCsv(guests, venue, assignments);
              toast.success('Exported seating plan PDF & CSV');
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>

      {/* Panel Toggle Strip */}
      <div className="flex items-center justify-between text-xs">
        <Button size="sm" variant="ghost" onClick={() => setLeftOpen((o) => !o)}>
          {leftOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          {leftOpen ? 'Hide Unassigned Panel' : `Show Unassigned (${unassignedConfirmed.length})`}
        </Button>
        <div className="hidden sm:flex items-center gap-3 text-xs text-[#737373] tabular-nums">
          <span>
            Score: <strong className="text-[#242424]">{breakdown?.overallScore ?? 0}%</strong>
          </span>
          <span>
            Assigned: <strong className="text-[#16835D]">{breakdown?.assignedCount ?? 0}</strong>
          </span>
          <span>
            Unassigned:{' '}
            <strong className={breakdown?.unassignedCount ? 'text-[#D97706]' : 'text-[#242424]'}>
              {breakdown?.unassignedCount ?? 0}
            </strong>
          </span>
          <span>
            Hard Violations:{' '}
            <strong className={breakdown?.hardViolations.length ? 'text-[#DC5555]' : 'text-[#16835D]'}>
              {breakdown?.hardViolations.length ?? 0}
            </strong>
          </span>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setRightOpen((o) => !o)}>
          {rightOpen ? 'Hide Inspector' : 'Show Table Inspector'}
          {rightOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
        </Button>
      </div>

      {/* 3-Panel Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Panel: Unassigned Guests */}
        {leftOpen && (
          <div className="rounded-[14px] border border-[#E8DFD0] bg-white p-3.5 shadow-card lg:col-span-3 flex flex-col max-h-[680px]">
            <div className="space-y-2.5 border-b border-[#E8DFD0] pb-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-sm font-semibold">Unassigned Guests</h2>
                <Badge variant={unassignedConfirmed.length > 0 ? 'warning' : 'success'}>
                  {unassignedConfirmed.length}
                </Badge>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#737373]" />
                <Input
                  value={leftSearch}
                  onChange={(e) => setLeftSearch(e.target.value)}
                  placeholder="Search unassigned..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Select
                  aria-label="Filter unassigned by requirement"
                  value={leftFilter}
                  onChange={(e) => setLeftFilter(e.target.value as typeof leftFilter)}
                  className="h-8 text-xs"
                >
                  <option value="ALL">All Needs</option>
                  <option value="WHEELCHAIR">Wheelchair</option>
                  <option value="WARM">Warm Zone</option>
                  <option value="VIP">VIP Only</option>
                </Select>
                <Select
                  aria-label="Filter unassigned by family"
                  value={familyFilter}
                  onChange={(e) => setFamilyFilter(e.target.value)}
                  className="h-8 text-xs"
                >
                  <option value="ALL">All Families</option>
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {unassignedConfirmed.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#737373]">
                  All matching confirmed guests are seated!
                </p>
              ) : (
                unassignedConfirmed.map((g) => (
                  <div
                    key={g.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/shaadisync-guest-id', g.id)}
                    className="cursor-grab rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-2.5 text-xs hover:border-[#C5A059]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#242424]">{g.fullName}</p>
                        <p className="text-[11px] text-[#737373]">
                          {g.familyName} • {g.ageCategory}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        {g.wheelchairRequired && (
                          <Accessibility className="h-3.5 w-3.5 text-[#3B82F6]" />
                        )}
                        {g.warmSeatingPreferred && <Flame className="h-3.5 w-3.5 text-[#C5A059]" />}
                      </div>
                    </div>
                    {selectedTable && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2 h-7 w-full text-[11px]"
                        onClick={() => handleAssignGuest(g.id, selectedTable.id)}
                      >
                        Seat at {selectedTable.name}
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Center Panel: Konva Canvas or Accessible Grid */}
        <div
          className={
            leftOpen && rightOpen
              ? 'lg:col-span-6'
              : leftOpen || rightOpen
                ? 'lg:col-span-9'
                : 'lg:col-span-12'
          }
        >
          {accessibleTableMode ? (
            <div className="grid max-h-[680px] gap-3 overflow-y-auto rounded-[14px] border border-[#E8DFD0] bg-white p-4 sm:grid-cols-2">
              {venue.tables.map((t) => {
                const count = Object.values(assignments).filter((a) => a.tableId === t.id).length;
                const isSelected = selectedTable?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTableId(t.id)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-[#C5A059] bg-[#F5EEDB]/40'
                        : 'border-[#E8DFD0] hover:bg-[#FAF8F3]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-sm font-semibold">{t.name}</span>
                      <Badge variant={count >= t.capacity ? 'success' : 'outline'}>
                        {count}/{t.capacity}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#737373]">
                      Zone: {t.zone}
                      {t.isWarm ? ' • Warm' : ''}
                      {t.isAccessible ? ' • Accessible' : ''}
                      {t.locked ? ' • Locked' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="h-[620px] lg:h-[680px]">
              <VenueCanvas
                venue={venue}
                assignments={assignments}
                guestsById={guestsById}
                violations={breakdown?.hardViolations ?? []}
                selectedTableId={selectedTable?.id ?? null}
                onSelectTable={(tid) => setSelectedTableId(tid)}
                editableLayout={moveTablesMode}
                onMoveTable={(tid, x, y) => updateVenueTable(tid, { x, y })}
                scale={scale}
                stagePos={stagePos}
                onStagePosChange={setStagePos}
                onWheelZoom={(deltaY) =>
                  setScale((s) =>
                    Math.max(0.35, Math.min(1.5, +(s + (deltaY < 0 ? 0.07 : -0.07)).toFixed(2))),
                  )
                }
                onDropGuestOnTable={handleAssignGuest}
              />
            </div>
          )}
        </div>

        {/* Right Panel: Selected Table & Optimization Summary */}
        {rightOpen && (
          <div className="rounded-[14px] border border-[#E8DFD0] bg-white p-3.5 shadow-card lg:col-span-3 flex flex-col max-h-[680px] overflow-y-auto space-y-4">
            {selectedTable && (
              <div className="space-y-3 border-b border-[#E8DFD0] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <Input
                    aria-label="Table name"
                    value={selectedTable.name}
                    onChange={(e) => updateVenueTable(selectedTable.id, { name: e.target.value })}
                    className="h-8 font-heading text-sm font-semibold"
                  />
                  <Button
                    size="sm"
                    variant={selectedTable.locked ? 'charcoal' : 'outline'}
                    onClick={() => toggleTableLock(selectedTable.id)}
                    aria-label={selectedTable.locked ? 'Unlock table' : 'Lock table'}
                  >
                    {selectedTable.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <Badge variant="outline">
                    {selectedTableOccupants.length}/{selectedTable.capacity} seats
                  </Badge>
                  {selectedTable.isWarm && <Badge>Warm Zone</Badge>}
                  {selectedTable.isAccessible && <Badge variant="info">Accessible</Badge>}
                  {selectedTable.isColdDraught && <Badge variant="muted">Cold Draught</Badge>}
                  {selectedTable.isVipPreferred && <Badge variant="charcoal">VIP Bay</Badge>}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#737373]">Table Capacity</span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 w-7 p-0"
                      onClick={() => {
                        if (selectedTable.capacity <= selectedTableOccupants.length) {
                          toast.error('Remove guests before reducing capacity below occupancy.');
                          return;
                        }
                        updateVenueTable(selectedTable.id, {
                          capacity: Math.max(4, selectedTable.capacity - 1),
                        });
                      }}
                    >
                      -
                    </Button>
                    <span className="w-6 text-center font-semibold tabular-nums">
                      {selectedTable.capacity}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 w-7 p-0"
                      onClick={() =>
                        updateVenueTable(selectedTable.id, {
                          capacity: Math.min(16, selectedTable.capacity + 1),
                        })
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#242424]">
                    Seated Guests ({selectedTableOccupants.length})
                  </p>
                  {selectedTableOccupants.length === 0 ? (
                    <p className="rounded-lg bg-[#FAF8F3] p-3 text-xs text-[#737373]">
                      No guests seated here yet.
                    </p>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                      {selectedTableOccupants.map(({ assignment, guest }) => (
                        <div
                          key={guest.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            swapSourceId === guest.id
                              ? 'border-[#C5A059] bg-[#F5EEDB]/40'
                              : 'border-[#E8DFD0] bg-[#FAF8F3]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#242424]">
                                #{assignment.seatNumber} {guest.fullName}
                              </p>
                              <p className="text-[11px] text-[#737373]">{guest.familyName}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title={assignment.locked ? 'Unlock seat' : 'Lock seat'}
                                onClick={() => {
                                  if (!isBackendMode()) {
                                    toggleGuestLock(guest.id);
                                    return;
                                  }
                                  const planId = useBackendPlanStore.getState().activePlanId;
                                  if (!planId) {
                                    toast.error('No active draft seating plan found.');
                                    return;
                                  }
                                  void seatingApi
                                    .assignSeat(
                                      activeEventId,
                                      planId,
                                      guest.id,
                                      assignment.tableId,
                                      !assignment.locked,
                                    )
                                    .then(() => refreshBackendEventDetails(activeEventId))
                                    .catch((err: unknown) =>
                                      toast.error(
                                        err instanceof Error ? err.message : 'Lock update failed',
                                      ),
                                    );
                                }}
                                className="rounded p-1 hover:bg-white"
                              >
                                {assignment.locked ? (
                                  <Lock className="h-3.5 w-3.5 text-[#242424]" />
                                ) : (
                                  <Unlock className="h-3.5 w-3.5 text-[#737373]" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Swap guest seat"
                                onClick={() => handleSwapAction(guest.id)}
                                className="rounded p-1 hover:bg-white"
                              >
                                <ArrowLeftRight className="h-3.5 w-3.5 text-[#8C6B2D]" />
                              </button>
                              <button
                                type="button"
                                title="Unassign guest"
                                onClick={() => {
                                  if (!isBackendMode()) {
                                    unassignGuest(guest.id);
                                    return;
                                  }
                                  const planId = useBackendPlanStore.getState().activePlanId;
                                  if (!planId) {
                                    toast.error('No active draft seating plan found.');
                                    return;
                                  }
                                  void seatingApi
                                    .removeAssignment(activeEventId, planId, guest.id)
                                    .then(async () => {
                                      await refreshBackendEventDetails(activeEventId);
                                      toast.success(`Unassigned ${guest.fullName}`);
                                    })
                                    .catch((err: unknown) =>
                                      toast.error(
                                        err instanceof Error ? err.message : 'Unassign failed',
                                      ),
                                    );
                                }}
                                className="rounded p-1 hover:bg-white"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[#DC5555]" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-1.5 text-[11px] leading-snug text-[#737373]">
                            {assignment.explanation}
                          </p>

                          {/* Move to another table */}
                          <Select
                            aria-label={`Move ${guest.fullName} to table`}
                            value={assignment.tableId}
                            onChange={(e) => handleAssignGuest(guest.id, e.target.value)}
                            className="mt-2 h-7 text-[11px]"
                          >
                            {venue.tables.map((t) => (
                              <option key={t.id} value={t.id}>
                                Move to {t.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Live Optimization Summary */}
            {breakdown && (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-semibold">Optimization Summary</h3>
                  <Badge variant={breakdown.isHardValid ? 'success' : 'destructive'}>
                    {breakdown.overallScore}% Soft Score
                  </Badge>
                </div>

                {breakdown.hardViolations.length > 0 && (
                  <div className="space-y-1 rounded-xl border border-[#DC5555]/30 bg-[#DC5555]/10 p-2.5 text-[#DC5555]">
                    <p className="flex items-center gap-1 font-semibold">
                      <AlertTriangle className="h-3.5 w-3.5" /> Hard Violations (
                      {breakdown.hardViolations.length})
                    </p>
                    {breakdown.hardViolations.slice(0, 3).map((v, i) => (
                      <p key={i} className="text-[11px]">
                        • {v.message}
                      </p>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-[#FAF8F3] p-2">
                    <p className="text-[#737373]">Families Together</p>
                    <p className="font-semibold tabular-nums">
                      {breakdown.familiesTogetherCount}/{breakdown.totalFamiliesWithMultipleConfirmed}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAF8F3] p-2">
                    <p className="text-[#737373]">Accessible Seated</p>
                    <p className="font-semibold tabular-nums">
                      {breakdown.accessibleAccommodated}/{breakdown.accessibleRequired}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAF8F3] p-2">
                    <p className="text-[#737373]">Warm Seniors</p>
                    <p className="font-semibold tabular-nums">
                      {breakdown.warmSatisfied}/{breakdown.warmPreferred}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FAF8F3] p-2">
                    <p className="text-[#737373]">Guests Moved</p>
                    <p className="font-semibold tabular-nums">{breakdown.movedCount}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
