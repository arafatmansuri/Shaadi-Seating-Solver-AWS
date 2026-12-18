import * as React from 'react';
import { Circle, Group, Layer, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import type { ConstraintViolation, Guest, SeatingAssignment, VenueLayout, VenueTable } from '@/types';

interface VenueCanvasProps {
  venue: VenueLayout;
  assignments: Record<string, SeatingAssignment>;
  guestsById: Map<string, Guest>;
  violations: ConstraintViolation[];
  selectedTableId: string | null;
  onSelectTable: (tableId: string) => void;
  editableLayout?: boolean;
  onMoveTable?: (tableId: string, x: number, y: number) => void;
  onMoveFeature?: (featureId: string, x: number, y: number) => void;
  scale: number;
  stagePos: { x: number; y: number };
  onStagePosChange: (pos: { x: number; y: number }) => void;
  onWheelZoom?: (deltaY: number) => void;
  onDropGuestOnTable?: (guestId: string, tableId: string) => void;
}

export function VenueCanvas({
  venue,
  assignments,
  guestsById,
  violations,
  selectedTableId,
  onSelectTable,
  editableLayout = false,
  onMoveTable,
  onMoveFeature,
  scale,
  stagePos,
  onStagePosChange,
  onWheelZoom,
  onDropGuestOnTable,
}: VenueCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<Konva.Stage | null>(null);
  const [size, setSize] = React.useState({ width: 820, height: 580 });
  const [hoveredTable, setHoveredTable] = React.useState<{
    table: VenueTable;
    count: number;
  } | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setSize({
        width: Math.max(320, el.clientWidth),
        height: Math.max(420, el.clientHeight),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const violatingTableIds = React.useMemo(
    () => new Set(violations.map((v) => v.tableId).filter((id): id is string => Boolean(id))),
    [violations],
  );

  const tableSeatMap = React.useMemo(() => {
    const map = new Map<string, SeatingAssignment[]>();
    for (const a of Object.values(assignments)) {
      if (!map.has(a.tableId)) map.set(a.tableId, []);
      map.get(a.tableId)!.push(a);
    }
    return map;
  }, [assignments]);

  const handleDragOver = (e: React.DragEvent) => {
    if (onDropGuestOnTable) e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!onDropGuestOnTable) return;
    e.preventDefault();
    const guestId = e.dataTransfer.getData('text/shaadisync-guest-id');
    if (!guestId || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const canvasX = (e.clientX - rect.left - stagePos.x) / scale;
    const canvasY = (e.clientY - rect.top - stagePos.y) / scale;

    let closest: VenueTable | null = null;
    let bestDist = Infinity;
    for (const t of venue.tables) {
      const d = Math.hypot(t.x - canvasX, t.y - canvasY);
      if (d <= t.radius + 26 && d < bestDist) {
        bestDist = d;
        closest = t;
      }
    }
    if (closest) {
      onDropGuestOnTable(guestId, closest.id);
    }
  };

  const getTableVisuals = (table: VenueTable, occupiedCount: number) => {
    const hasViolation = violatingTableIds.has(table.id) || occupiedCount > table.capacity;
    if (hasViolation) {
      return { fill: '#FEF2F2', stroke: '#DC5555', badge: '!' };
    }
    if (table.isWarm && !table.isColdDraught) {
      return {
        fill: occupiedCount >= table.capacity ? '#F5EEDB' : '#FCF9F2',
        stroke: '#C5A059',
        badge: 'W',
      };
    }
    if (table.isAccessible) {
      return {
        fill: '#EFF6FF',
        stroke: '#3B82F6',
        badge: 'A',
      };
    }
    if (table.isColdDraught) {
      return {
        fill: '#F1F5F9',
        stroke: '#64748B',
        badge: 'C',
      };
    }
    if (occupiedCount >= table.capacity) {
      return {
        fill: '#ECFDF5',
        stroke: '#16835D',
        badge: 'F',
      };
    }
    return {
      fill: '#FFFFFF',
      stroke: '#D8CEBC',
      badge: 'S',
    };
  };

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="relative h-full min-h-[460px] w-full overflow-hidden rounded-[14px] border border-[#E8DFD0] bg-[#FAF8F3]"
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        scaleX={scale}
        scaleY={scale}
        x={stagePos.x}
        y={stagePos.y}
        draggable
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            onStagePosChange({ x: e.target.x(), y: e.target.y() });
          }
        }}
        onWheel={(e) => {
          if (!onWheelZoom) return;
          e.evt.preventDefault();
          onWheelZoom(e.evt.deltaY);
        }}
      >
        <Layer>
          {/* Canvas Backdrop */}
          <Rect
            x={0}
            y={0}
            width={venue.canvasWidth}
            height={venue.canvasHeight}
            fill="#FAF8F3"
            stroke="#E8DFD0"
            strokeWidth={2}
            cornerRadius={16}
          />

          {/* Zones first */}
          {venue.features
            .filter((f) => f.type === 'warmZone' || f.type === 'pathway' || f.type === 'coldZone')
            .map((f) => {
              const fill =
                f.type === 'warmZone'
                  ? 'rgba(197, 160, 89, 0.12)'
                  : f.type === 'pathway'
                    ? 'rgba(59, 130, 246, 0.08)'
                    : 'rgba(100, 116, 139, 0.11)';
              const stroke =
                f.type === 'warmZone'
                  ? '#C5A059'
                  : f.type === 'pathway'
                    ? '#3B82F6'
                    : '#64748B';
              return (
                <Group key={f.id} x={f.x} y={f.y}>
                  <Rect
                    width={f.width ?? 220}
                    height={f.height ?? 120}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={1}
                    dash={[6, 4]}
                    cornerRadius={14}
                  />
                  <Text
                    text={f.label}
                    x={12}
                    y={8}
                    fontSize={12}
                    fontStyle="bold"
                    fill={stroke}
                  />
                </Group>
              );
            })}

          {/* Architectural landmarks (Stage, Entrance, Exit, Heaters) */}
          {venue.features
            .filter((f) => f.type !== 'warmZone' && f.type !== 'pathway' && f.type !== 'coldZone')
            .map((f) => {
              if (f.type === 'heater') {
                return (
                  <Group
                    key={f.id}
                    x={f.x}
                    y={f.y}
                    draggable={editableLayout}
                    onDragEnd={(e) => onMoveFeature?.(f.id, e.target.x(), e.target.y())}
                  >
                    <Circle
                      radius={f.radius ?? 18}
                      fill="#FEF3C7"
                      stroke="#D97706"
                      strokeWidth={2.5}
                    />
                    <Text
                      text="🔥"
                      x={-9}
                      y={-9}
                      fontSize={15}
                    />
                    <Text
                      text={f.label}
                      x={-45}
                      y={22}
                      width={90}
                      align="center"
                      fontSize={10}
                      fill="#92400E"
                    />
                  </Group>
                );
              }
              const bg =
                f.type === 'stage' ? '#242424' : f.type === 'entrance' ? '#16835D' : '#64748B';
              const textColor = f.type === 'stage' ? '#C5A059' : '#FFFFFF';
              const w = f.width ?? 200;
              const h = f.height ?? 48;
              return (
                <Group
                  key={f.id}
                  x={f.x}
                  y={f.y}
                  draggable={editableLayout}
                  onDragEnd={(e) => onMoveFeature?.(f.id, e.target.x(), e.target.y())}
                >
                  <Rect width={w} height={h} fill={bg} cornerRadius={12} shadowBlur={6} shadowOpacity={0.12} />
                  <Text
                    text={f.label}
                    width={w}
                    height={h}
                    align="center"
                    verticalAlign="middle"
                    fontSize={f.type === 'stage' ? 17 : 12}
                    fontStyle="bold"
                    fill={textColor}
                  />
                </Group>
              );
            })}

          {/* 40+ Round Banquet Tables with radial seats */}
          {venue.tables.map((table) => {
            const seatAssignments = tableSeatMap.get(table.id) ?? [];
            const occupiedCount = seatAssignments.length;
            const isSelected = selectedTableId === table.id;
            const visuals = getTableVisuals(table, occupiedCount);
            const occupiedSeats = new Set(seatAssignments.map((a) => a.seatNumber));

            return (
              <Group
                key={table.id}
                x={table.x}
                y={table.y}
                draggable={editableLayout}
                onClick={() => onSelectTable(table.id)}
                onTap={() => onSelectTable(table.id)}
                onMouseEnter={() => setHoveredTable({ table, count: occupiedCount })}
                onMouseLeave={() => setHoveredTable(null)}
                onDragEnd={(e) => onMoveTable?.(table.id, e.target.x(), e.target.y())}
              >
                {/* Selection Halo */}
                {isSelected && (
                  <Circle
                    radius={table.radius + 17}
                    stroke="#C5A059"
                    strokeWidth={3}
                    dash={[5, 3]}
                  />
                )}

                {/* Radial Seats */}
                {Array.from({ length: table.capacity }, (_, idx) => {
                  const seatNum = idx + 1;
                  const angle = (idx / table.capacity) * Math.PI * 2 - Math.PI / 2;
                  const sx = Math.cos(angle) * (table.radius + 9);
                  const sy = Math.sin(angle) * (table.radius + 9);
                  const isTaken = occupiedSeats.has(seatNum);
                  const seatAssign = seatAssignments.find((a) => a.seatNumber === seatNum);
                  const guest = seatAssign ? guestsById.get(seatAssign.guestId) : undefined;
                  const seatColor = !isTaken
                    ? '#E8DFD0'
                    : guest?.wheelchairRequired
                      ? '#3B82F6'
                      : seatAssign?.locked
                        ? '#242424'
                        : '#16835D';

                  return (
                    <Circle
                      key={seatNum}
                      x={sx}
                      y={sy}
                      radius={5}
                      fill={seatColor}
                      stroke="#FFFFFF"
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Main Table Circle */}
                <Circle
                  radius={table.radius}
                  fill={visuals.fill}
                  stroke={visuals.stroke}
                  strokeWidth={isSelected ? 4 : 2.5}
                  shadowBlur={isSelected ? 10 : 4}
                  shadowOpacity={0.12}
                />

                {/* Table Label */}
                <Text
                  text={`T${table.tableNumber}`}
                  x={-table.radius}
                  y={-15}
                  width={table.radius * 2}
                  align="center"
                  fontSize={13}
                  fontStyle="bold"
                  fill="#242424"
                />
                <Text
                  text={`${occupiedCount}/${table.capacity}`}
                  x={-table.radius}
                  y={2}
                  width={table.radius * 2}
                  align="center"
                  fontSize={11}
                  fill="#737373"
                />

                {/* Zone & Lock indicator */}
                <Text
                  text={`${visuals.badge}${table.locked ? ' 🔒' : ''}`}
                  x={-table.radius}
                  y={16}
                  width={table.radius * 2}
                  align="center"
                  fontSize={9}
                  fontStyle="bold"
                  fill={visuals.stroke}
                />
              </Group>
            );
          })}
        </Layer>
      </Stage>

      {/* Hover Tooltip */}
      {hoveredTable && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-[#E8DFD0] bg-white/95 px-3 py-2 text-xs shadow-card">
          <p className="font-semibold text-[#242424]">
            {hoveredTable.table.name} ({hoveredTable.count}/{hoveredTable.table.capacity})
          </p>
          <p className="text-[#737373]">
            Zone: {hoveredTable.table.zone}
            {hoveredTable.table.isWarm ? ' • Warm' : ''}
            {hoveredTable.table.isAccessible ? ' • Accessible' : ''}
            {hoveredTable.table.isVipPreferred ? ' • VIP Bay' : ''}
            {hoveredTable.table.locked ? ' • Locked' : ''}
          </p>
        </div>
      )}

      {/* Legend Bar */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8DFD0] bg-white/90 px-3 py-2 text-[11px] text-[#737373] backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C5A059]" /> Warm (W)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6]" /> Accessible (A)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16835D]" /> Full Valid (F)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D8CEBC]" /> Standard (S)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" /> Cold Draught (C)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC5555]" /> Violation (!)
          </span>
        </div>
        <span>Drag canvas to pan • Scroll or toolbar to zoom</span>
      </div>
    </div>
  );
}
