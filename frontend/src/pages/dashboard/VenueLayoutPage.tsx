import * as React from 'react';
import {
  AlertTriangle,
  Flame,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { VenueCanvas } from '@/components/seating/VenueCanvas';
import { ConfirmDialog } from '@/components/common/StatusFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { isBackendMode } from '@/config/env';
import { venueApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails } from '@/store/useBackendSync';
import { useCurrentEventBreakdown, EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';

export function VenueLayoutPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);

  const addVenueTable = useWeddingStore((s) => s.addVenueTable);
  const updateVenueTable = useWeddingStore((s) => s.updateVenueTable);
  const deleteVenueTable = useWeddingStore((s) => s.deleteVenueTable);
  const addVenueFeature = useWeddingStore((s) => s.addVenueFeature);
  const updateVenueFeature = useWeddingStore((s) => s.updateVenueFeature);
  const resetVenueLayout = useWeddingStore((s) => s.resetVenueLayout);
  const unassignGuest = useWeddingStore((s) => s.unassignGuest);
  const breakdown = useCurrentEventBreakdown();
  const role = useActiveEventRole(activeEventId);
  const canManageVenue = !isBackendMode() || role === 'ADMIN' || role === null;

  const [selectedTableId, setSelectedTableId] = React.useState<string | null>(
    venue?.tables[0]?.id ?? null,
  );
  const [scale, setScale] = React.useState(0.62);
  const [stagePos, setStagePos] = React.useState({ x: 12, y: 12 });
  const [resetConfirm, setResetConfirm] = React.useState(false);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkStart, setBulkStart] = React.useState(1);
  const [bulkCount, setBulkCount] = React.useState(5);
  const [bulkCapacity, setBulkCapacity] = React.useState(10);
  const [bulkZone, setBulkZone] = React.useState<'WARM' | 'NEUTRAL' | 'COLD'>('NEUTRAL');
  const [bulkAccessible, setBulkAccessible] = React.useState(false);
  const [bulkAccessibleSeats, setBulkAccessibleSeats] = React.useState(0);
  const [bulkDraught, setBulkDraught] = React.useState(false);
  const [bulkSubmitting, setBulkSubmitting] = React.useState(false);
  const layoutTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const featureTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleLayoutSave = React.useCallback(
    (tableId: string, x: number, y: number) => {
      if (!isBackendMode() || !venue) return;
      if (layoutTimerRef.current) clearTimeout(layoutTimerRef.current);
      layoutTimerRef.current = setTimeout(() => {
        const nextTables = venue.tables.map((t) =>
          t.id === tableId ? { tableId: t.id, positionX: x, positionY: y } : { tableId: t.id, positionX: t.x, positionY: t.y },
        );
        void venueApi
          .saveLayout(activeEventId, nextTables)
          .catch((err: unknown) =>
            toast.error(err instanceof Error ? err.message : 'Failed to save layout'),
          );
      }, 450);
    },
    [activeEventId, venue],
  );

  const scheduleFeatureSave = React.useCallback(
    (featureId: string, x: number, y: number) => {
      if (!isBackendMode() || !venue) return;
      if (featureTimerRef.current) clearTimeout(featureTimerRef.current);
      featureTimerRef.current = setTimeout(() => {
        const nextFeatures = venue.features.map((f) =>
          f.id === featureId ? { ...f, x, y } : f,
        );
        void venueApi
          .saveFeatures(activeEventId, nextFeatures)
          .catch((err: unknown) =>
            toast.error(err instanceof Error ? err.message : 'Failed to save venue features'),
          );
      }, 450);
    },
    [activeEventId, venue],
  );

  const persistTablePatch = (tableId: string, updates: Parameters<typeof updateVenueTable>[1]) => {
    updateVenueTable(tableId, updates);
    if (!isBackendMode()) return;
    void venueApi
      .updateTable(activeEventId, tableId, updates)
      .catch((err: unknown) =>
        toast.error(err instanceof Error ? err.message : 'Failed to update table'),
      );
  };

  const guestsById = React.useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);

  if (!venue) return null;

  const selectedTable = venue.tables.find((t) => t.id === selectedTableId) ?? venue.tables[0];
  const selectedOccupants = selectedTable
    ? Object.values(assignments).filter((a) => a.tableId === selectedTable.id)
    : [];

  const handleAddTable = async () => {
    const nextNum =
      venue.tables.reduce((max, t) => Math.max(max, t.tableNumber), 0) + 1;
    const payload = {
      name: `Table ${nextNum}`,
      tableNumber: nextNum,
      capacity: 10,
      x: 180 + ((nextNum * 45) % 900),
      y: 780,
      radius: 42,
      zone: 'standard' as const,
      isWarm: false,
      isAccessible: false,
      isColdDraught: false,
      isVipPreferred: false,
      locked: false,
    };
    if (!isBackendMode()) {
      const created = addVenueTable(payload);
      setSelectedTableId(created.id);
      toast.success(`Added ${created.name}`);
      return;
    }
    try {
      const created = await venueApi.createTable(activeEventId, payload);
      await refreshBackendEventDetails(activeEventId);
      setSelectedTableId(created.id);
      toast.success(`Added ${created.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create table');
    }
  };

  const handleAddHeater = () => {
    const heaterCount = venue.features.filter((f) => f.type === 'heater').length + 1;
    addVenueFeature({
      type: 'heater',
      label: `Patio Heater H${heaterCount}`,
      x: 320 + heaterCount * 40,
      y: 260,
      radius: 18,
    });
    toast.success(`Added Patio Heater H${heaterCount} — drag on canvas to position`);
  };

  const handleCapacityChange = (newCap: number) => {
    if (!selectedTable) return;
    if (newCap < selectedOccupants.length) {
      toast.warning(
        `Capacity (${newCap}) is below current occupancy (${selectedOccupants.length}). Excess guests must be reassigned.`,
      );
    }
    persistTablePatch(selectedTable.id, { capacity: Math.max(2, Math.min(20, newCap)) });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Venue Layout Editor</h1>
          <p className="text-sm text-[#737373]">
            Drag tables and heaters on the canvas, adjust capacities, and configure winter zones.
          </p>
        </div>

        {canManageVenue && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={handleAddHeater}>
            <Flame className="h-3.5 w-3.5 text-[#D97706]" />
            Add Heater
          </Button>
          <Button size="sm" onClick={handleAddTable}>
            <Plus className="h-3.5 w-3.5" />
            Add Table
          </Button>
          {isBackendMode() && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const nextNum =
                  venue.tables.reduce((max, t) => Math.max(max, t.tableNumber), 0) + 1;
                setBulkStart(nextNum);
                setBulkOpen(true);
              }}
            >
              Bulk Create
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setResetConfirm(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Layout
          </Button>
        </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-white px-3.5 py-2 text-xs">
            <span>
              <strong>{venue.tables.length}</strong> tables •{' '}
              <strong>{venue.tables.reduce((s, t) => s + t.capacity, 0)}</strong> total seats
            </span>
            <div className="flex items-center gap-1.5">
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
                onClick={() => setScale((s) => Math.min(1.4, +(s + 0.1).toFixed(2)))}
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="h-[580px]">
            <VenueCanvas
              venue={venue}
              assignments={assignments}
              guestsById={guestsById}
              violations={breakdown?.hardViolations ?? []}
              selectedTableId={selectedTable?.id ?? null}
              onSelectTable={setSelectedTableId}
              editableLayout
              onMoveTable={(tid, x, y) => {
                updateVenueTable(tid, { x, y });
                scheduleLayoutSave(tid, x, y);
              }}
              onMoveFeature={(fid, x, y) => {
                updateVenueFeature(fid, { x, y });
                scheduleFeatureSave(fid, x, y);
              }}
              scale={scale}
              stagePos={stagePos}
              onStagePosChange={setStagePos}
              onWheelZoom={(deltaY) =>
                setScale((s) =>
                  Math.max(0.35, Math.min(1.4, +(s + (deltaY < 0 ? 0.07 : -0.07)).toFixed(2))),
                )
              }
            />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-4">
          {selectedTable ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{selectedTable.name} Properties</CardTitle>
                  <Badge variant="outline">
                    {selectedOccupants.length}/{selectedTable.capacity} seated
                  </Badge>
                </div>
                <CardDescription>
                  Drag the table directly on the canvas to reposition it.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="space-y-1.5">
                  <Label htmlFor="tbl-name">Table Name</Label>
                  <Input
                    id="tbl-name"
                    value={selectedTable.name}
                    onChange={(e) => persistTablePatch(selectedTable.id, { name: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tbl-cap">Seat Capacity</Label>
                  <Input
                    id="tbl-cap"
                    type="number"
                    min={2}
                    max={20}
                    value={selectedTable.capacity}
                    onChange={(e) => handleCapacityChange(Number(e.target.value))}
                  />
                </div>

                {selectedOccupants.length > selectedTable.capacity && (
                  <div className="space-y-2 rounded-xl border border-[#DC5555]/40 bg-[#DC5555]/10 p-3 text-xs text-[#DC5555]">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4" /> Over Capacity Warning
                    </p>
                    <p>
                      {selectedOccupants.length - selectedTable.capacity} excess guest(s) seated
                      here. Unassign excess guests to resolve before optimizing:
                    </p>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        const excess = selectedOccupants.slice(selectedTable.capacity);
                        for (const a of excess) unassignGuest(a.guestId);
                        toast.success(`Unassigned ${excess.length} excess guest(s)`);
                      }}
                    >
                      Unassign Excess Guests
                    </Button>
                  </div>
                )}

                <div className="space-y-2.5 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span>Warm Zone (Near Heaters)</span>
                    <Switch
                      checked={selectedTable.isWarm}
                      onCheckedChange={(checked) =>
                        persistTablePatch(selectedTable.id, {
                          isWarm: checked,
                          zone: checked ? 'warm' : selectedTable.isAccessible ? 'accessible' : 'standard',
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Wheelchair Accessible Bay</span>
                    <Switch
                      checked={selectedTable.isAccessible}
                      onCheckedChange={(checked) =>
                        persistTablePatch(selectedTable.id, {
                          isAccessible: checked,
                          zone: checked ? 'accessible' : selectedTable.isWarm ? 'warm' : 'standard',
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Cold Draught Zone</span>
                    <Switch
                      checked={selectedTable.isColdDraught}
                      onCheckedChange={(checked) =>
                        persistTablePatch(selectedTable.id, {
                          isColdDraught: checked,
                          zone: checked ? 'cold' : selectedTable.isWarm ? 'warm' : 'standard',
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>VIP Preferred Location</span>
                    <Switch
                      checked={selectedTable.isVipPreferred}
                      onCheckedChange={(checked) =>
                        persistTablePatch(selectedTable.id, { isVipPreferred: checked })
                      }
                    />
                  </div>
                </div>

                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    if (!isBackendMode()) {
                      const res = deleteVenueTable(selectedTable.id);
                      if (!res.ok) {
                        toast.error(res.error);
                      } else {
                        toast.success(`Deleted ${selectedTable.name}`);
                        setSelectedTableId(venue.tables[0]?.id ?? null);
                      }
                      return;
                    }
                    void venueApi
                      .deleteTable(activeEventId, selectedTable.id)
                      .then(async () => {
                        await refreshBackendEventDetails(activeEventId);
                        toast.success(`Deleted ${selectedTable.name}`);
                        setSelectedTableId(venue.tables[0]?.id ?? null);
                      })
                      .catch((err: unknown) =>
                        toast.error(err instanceof Error ? err.message : 'Failed to delete table'),
                      );
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Empty Table
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Venue Markers</CardTitle>
              <CardDescription>Stage, entrances, exits &amp; radiant heaters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {venue.features
                .filter((f) => f.type === 'heater' || f.type === 'stage' || f.type === 'entrance' || f.type === 'exit')
                .map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-lg border border-[#E8DFD0] px-3 py-2"
                  >
                    <span className="font-medium">{f.label}</span>
                    <Badge variant="outline">{f.type}</Badge>
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirm}
        onOpenChange={setResetConfirm}
        title="Reset Venue Layout?"
        description="Restore all 40 default round tables, heaters, and accessible zones?"
        confirmLabel="Reset Layout"
        destructive
        onConfirm={() => {
          if (!isBackendMode()) {
            resetVenueLayout();
            toast.success('Venue layout restored to default 40-table configuration');
            return;
          }
          const gridPositions = venue.tables.map((t, index) => ({
            tableId: t.id,
            positionX: 120 + (index % 8) * 145,
            positionY: 200 + Math.floor(index / 8) * 130,
          }));
          void venueApi
            .saveLayout(activeEventId, gridPositions)
            .then(async () => {
              await refreshBackendEventDetails(activeEventId);
              toast.success('Reset table positions to default grid layout on server');
            })
            .catch((err: unknown) =>
              toast.error(err instanceof Error ? err.message : 'Failed to reset layout'),
            );
        }}
      />

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogHeader>
          <DialogTitle>Bulk Create Tables</DialogTitle>
          <DialogDescription>
            Create multiple numbered tables in PostgreSQL in a single atomic transaction.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (bulkAccessible && bulkAccessibleSeats > bulkCapacity) {
              toast.error('Accessible seats cannot exceed table capacity.');
              return;
            }
            setBulkSubmitting(true);
            void venueApi
              .bulkCreateTables(activeEventId, {
                startingTableNumber: Math.max(1, bulkStart),
                numberOfTables: Math.max(1, Math.min(200, bulkCount)),
                capacityPerTable: Math.max(1, bulkCapacity),
                zone: bulkZone,
                isAccessible: bulkAccessible,
                accessibleSeatCapacity: bulkAccessible ? bulkAccessibleSeats : 0,
                nearDraught: bulkDraught,
              })
              .then(async (created) => {
                await refreshBackendEventDetails(activeEventId);
                toast.success(`Created ${created.length} tables on server`);
                setBulkOpen(false);
              })
              .catch((err: unknown) =>
                toast.error(err instanceof Error ? err.message : 'Bulk create failed'),
              )
              .finally(() => setBulkSubmitting(false));
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="bulk-start">Start #</Label>
              <Input
                id="bulk-start"
                type="number"
                min={1}
                value={bulkStart}
                onChange={(e) => setBulkStart(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bulk-count">Count</Label>
              <Input
                id="bulk-count"
                type="number"
                min={1}
                max={200}
                value={bulkCount}
                onChange={(e) => setBulkCount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bulk-cap">Capacity</Label>
              <Input
                id="bulk-cap"
                type="number"
                min={1}
                max={100}
                value={bulkCapacity}
                onChange={(e) => setBulkCapacity(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="bulk-zone">Thermal Zone</Label>
            <Select
              id="bulk-zone"
              value={bulkZone}
              onChange={(e) => setBulkZone(e.target.value as 'WARM' | 'NEUTRAL' | 'COLD')}
            >
              <option value="WARM">WARM</option>
              <option value="NEUTRAL">NEUTRAL</option>
              <option value="COLD">COLD</option>
            </Select>
          </div>
          <div className="space-y-2 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3">
            <div className="flex items-center justify-between">
              <span>Wheelchair Accessible</span>
              <Switch checked={bulkAccessible} onCheckedChange={setBulkAccessible} />
            </div>
            {bulkAccessible && (
              <div className="space-y-1">
                <Label htmlFor="bulk-acc-seats">Accessible Seats per Table</Label>
                <Input
                  id="bulk-acc-seats"
                  type="number"
                  min={0}
                  max={bulkCapacity}
                  value={bulkAccessibleSeats}
                  onChange={(e) => setBulkAccessibleSeats(Number(e.target.value))}
                />
              </div>
            )}
            <div className="flex items-center justify-between">
              <span>Near Cold Draught</span>
              <Switch checked={bulkDraught} onCheckedChange={setBulkDraught} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={bulkSubmitting}>
              {bulkSubmitting ? 'Creating...' : `Create ${bulkCount} Table(s)`}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
