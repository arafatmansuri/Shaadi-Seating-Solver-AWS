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
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { useCurrentEventBreakdown, useWeddingStore } from '@/store/useWeddingStore';

export function VenueLayoutPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? []);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? {});

  const addVenueTable = useWeddingStore((s) => s.addVenueTable);
  const updateVenueTable = useWeddingStore((s) => s.updateVenueTable);
  const deleteVenueTable = useWeddingStore((s) => s.deleteVenueTable);
  const addVenueFeature = useWeddingStore((s) => s.addVenueFeature);
  const updateVenueFeature = useWeddingStore((s) => s.updateVenueFeature);
  const resetVenueLayout = useWeddingStore((s) => s.resetVenueLayout);
  const unassignGuest = useWeddingStore((s) => s.unassignGuest);
  const breakdown = useCurrentEventBreakdown();

  const [selectedTableId, setSelectedTableId] = React.useState<string | null>(
    venue?.tables[0]?.id ?? null,
  );
  const [scale, setScale] = React.useState(0.62);
  const [stagePos, setStagePos] = React.useState({ x: 12, y: 12 });
  const [resetConfirm, setResetConfirm] = React.useState(false);

  const guestsById = React.useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);

  if (!venue) return null;

  const selectedTable = venue.tables.find((t) => t.id === selectedTableId) ?? venue.tables[0];
  const selectedOccupants = selectedTable
    ? Object.values(assignments).filter((a) => a.tableId === selectedTable.id)
    : [];

  const handleAddTable = () => {
    const nextNum =
      venue.tables.reduce((max, t) => Math.max(max, t.tableNumber), 0) + 1;
    const created = addVenueTable({
      name: `Table ${nextNum}`,
      tableNumber: nextNum,
      capacity: 10,
      x: 180 + ((nextNum * 45) % 900),
      y: 780,
      radius: 42,
      zone: 'standard',
      isWarm: false,
      isAccessible: false,
      isColdDraught: false,
      isVipPreferred: false,
      locked: false,
    });
    setSelectedTableId(created.id);
    toast.success(`Added ${created.name}`);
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
    updateVenueTable(selectedTable.id, { capacity: Math.max(2, Math.min(20, newCap)) });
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

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={handleAddHeater}>
            <Flame className="h-3.5 w-3.5 text-[#D97706]" />
            Add Heater
          </Button>
          <Button size="sm" onClick={handleAddTable}>
            <Plus className="h-3.5 w-3.5" />
            Add Table
          </Button>
          <Button size="sm" variant="outline" onClick={() => setResetConfirm(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Layout
          </Button>
        </div>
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
              onMoveTable={(tid, x, y) => updateVenueTable(tid, { x, y })}
              onMoveFeature={(fid, x, y) => updateVenueFeature(fid, { x, y })}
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
                    onChange={(e) => updateVenueTable(selectedTable.id, { name: e.target.value })}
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
                        updateVenueTable(selectedTable.id, {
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
                        updateVenueTable(selectedTable.id, {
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
                        updateVenueTable(selectedTable.id, {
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
                        updateVenueTable(selectedTable.id, { isVipPreferred: checked })
                      }
                    />
                  </div>
                </div>

                <Button
                  variant="destructive"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    const res = deleteVenueTable(selectedTable.id);
                    if (!res.ok) {
                      toast.error(res.error);
                    } else {
                      toast.success(`Deleted ${selectedTable.name}`);
                      setSelectedTableId(venue.tables[0]?.id ?? null);
                    }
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
          resetVenueLayout();
          toast.success('Venue layout restored to default 40-table configuration');
        }}
      />
    </div>
  );
}
