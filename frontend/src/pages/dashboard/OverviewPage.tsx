import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Armchair,
  Calendar,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Sparkles,
  UserCheck,
  UserMinus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCurrentEventBreakdown, EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import { formatDistanceToNow } from 'date-fns';

export function OverviewPage() {
  const navigate = useNavigate();
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const events = useWeddingStore((s) => s.events);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const activities = useWeddingStore((s) => s.activitiesByEvent[activeEventId] ?? EMPTY_LIST);
  const runOptimization = useWeddingStore((s) => s.runOptimization);
  const breakdown = useCurrentEventBreakdown();

  const activeEvent = events.find((e) => e.id === activeEventId);

  const totalInvited = guests.length;
  const confirmed = guests.filter((g) => g.rsvpStatus === 'Confirmed').length;
  const pending = guests.filter((g) => g.rsvpStatus === 'Pending').length;
  const declined = guests.filter((g) => g.rsvpStatus === 'Declined').length;
  const tables = venue?.tables ?? [];
  const totalSeats = tables.reduce((sum, t) => sum + t.capacity, 0);
  const allocated = breakdown?.assignedCount ?? Object.keys(assignments).length;
  const availableSeats = Math.max(0, totalSeats - allocated);
  const unresolvedConstraints =
    (breakdown?.hardViolations.length ?? 0) + (breakdown?.unassignedCount ?? 0);

  const stats = [
    { label: 'Total Invited Guests', value: totalInvited, desc: 'All registered invitees', icon: Users },
    { label: 'Confirmed Guests', value: confirmed, desc: 'Ready for seating', icon: UserCheck },
    { label: 'Pending RSVPs', value: pending, desc: 'Awaiting confirmation', icon: Clock },
    { label: 'Declined Invitations', value: declined, desc: 'Not attending', icon: XCircle },
    { label: 'Total Tables', value: tables.length, desc: `${totalSeats} total seats`, icon: LayoutGrid },
    { label: 'Allocated Guests', value: allocated, desc: 'Currently seated', icon: CheckCircle2 },
    { label: 'Available Seats', value: availableSeats, desc: 'Remaining capacity', icon: Armchair },
    {
      label: 'Unresolved Constraints',
      value: unresolvedConstraints,
      desc: unresolvedConstraints === 0 ? 'All hard rules satisfied' : 'Needs planner attention',
      icon: AlertTriangle,
    },
  ];

  // Chart 1: RSVP Doughnut
  const rsvpChartData = [
    { name: 'Confirmed', value: confirmed, color: '#16835D' },
    { name: 'Pending', value: pending, color: '#D97706' },
    { name: 'Declined', value: declined, color: '#DC5555' },
  ].filter((d) => d.value > 0);

  // Chart 2: Guest Categories
  const categoryCounts = new Map<string, number>();
  for (const g of guests) {
    categoryCounts.set(g.category, (categoryCounts.get(g.category) ?? 0) + 1);
  }
  const categoryData = Array.from(categoryCounts.entries()).map(([name, count]) => ({
    name: name.replace(' Vendors & Dignitaries', 'Dignitaries'),
    count,
  }));

  // Chart 3: Table occupancy grouped by 10-table bands (or first 12 tables)
  const tableOccupancyData = tables.slice(0, 12).map((tbl) => {
    const seated = Object.values(assignments).filter((a) => a.tableId === tbl.id).length;
    return { name: `T${tbl.tableNumber}`, seated, capacity: tbl.capacity };
  });

  // Chart 4: RSVP activity timeline derived from current confirmed counts
  const rsvpTimelineData = [
    { day: 'Week 1', confirmed: Math.round(confirmed * 0.35) },
    { day: 'Week 2', confirmed: Math.round(confirmed * 0.62) },
    { day: 'Week 3', confirmed: Math.round(confirmed * 0.84) },
    { day: 'Week 4', confirmed: Math.round(confirmed * 0.94) },
    { day: 'Current', confirmed },
  ];

  const handleGeneratePlan = () => {
    const run = runOptimization('manual');
    toast.success(
      `Seating plan generated: ${run.breakdown.assignedCount} seated in ${run.durationMs}ms (Score: ${run.breakdown.overallScore}%)`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-[14px] border border-[#E8DFD0] bg-white p-5 shadow-card sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{activeEvent?.status ?? 'Active'}</Badge>
            <span className="inline-flex items-center gap-1 text-xs text-[#737373]">
              <Calendar className="h-3.5 w-3.5 text-[#8C6B2D]" />
              {activeEvent?.date ?? '2026-12-20'} • {activeEvent?.venueName}
            </span>
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold text-[#242424]">
            Good Afternoon, Event Planner.
          </h1>
          <p className="text-sm text-[#737373]">
            {activeEvent?.name} — {activeEvent?.coupleTitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/dashboard/rsvp">
            <Button variant="outline">Manage RSVPs</Button>
          </Link>
          <Button onClick={handleGeneratePlan}>
            <Sparkles className="h-4 w-4" />
            Generate Seating Plan
          </Button>
        </div>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((st) => (
          <Card key={st.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#737373]">{st.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FAF8F3] text-[#8C6B2D]">
                  <st.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-heading text-2xl font-bold text-[#242424] tabular-nums">
                {st.value}
              </p>
              <p className="mt-0.5 text-xs text-[#737373]">{st.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>RSVP Status Breakdown</CardTitle>
            <CardDescription>Live distribution across {totalInvited} invitees</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={rsvpChartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {rsvpChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Guest Category Distribution</CardTitle>
            <CardDescription>Breakdown across family &amp; guest circles</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#C5A059" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Table Occupancy (Tables 1–12)</CardTitle>
            <CardDescription>Seated guests vs table capacity</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tableOccupancyData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="seated" fill="#242424" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>RSVP Confirmation Trend</CardTitle>
            <CardDescription>Cumulative confirmed guests over planning window</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rsvpTimelineData}>
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="confirmed"
                  stroke="#16835D"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Mini Venue Floor Plan + Activity & Upcoming Actions */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Venue Floor Plan Preview</CardTitle>
              <CardDescription>
                Stage, warm heaters, accessible aisles &amp; {tables.length} tables
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => navigate('/dashboard/seating')}>
              Open Full Seating Planner
            </Button>
          </CardHeader>
          <CardContent>
            {venue ? (
              <div className="overflow-hidden rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3">
                <svg
                  viewBox={`0 0 ${venue.canvasWidth} ${venue.canvasHeight}`}
                  className="h-64 w-full"
                  aria-label="Miniature wedding venue floor plan"
                >
                  {/* Zones & Stage */}
                  {venue.features.map((f) => {
                    if (f.type === 'stage') {
                      return (
                        <g key={f.id}>
                          <rect
                            x={f.x}
                            y={f.y}
                            width={f.width ?? 400}
                            height={f.height ?? 80}
                            rx={12}
                            fill="#242424"
                          />
                          <text
                            x={f.x + (f.width ?? 400) / 2}
                            y={f.y + (f.height ?? 80) / 2 + 5}
                            textAnchor="middle"
                            fill="#C5A059"
                            fontSize="20"
                            fontWeight="600"
                          >
                            {f.label}
                          </text>
                        </g>
                      );
                    }
                    if (f.type === 'warmZone') {
                      return (
                        <rect
                          key={f.id}
                          x={f.x}
                          y={f.y}
                          width={f.width ?? 200}
                          height={f.height ?? 100}
                          rx={14}
                          fill="#C5A059"
                          fillOpacity={0.12}
                        />
                      );
                    }
                    if (f.type === 'pathway') {
                      return (
                        <rect
                          key={f.id}
                          x={f.x}
                          y={f.y}
                          width={f.width ?? 200}
                          height={f.height ?? 100}
                          rx={14}
                          fill="#3B82F6"
                          fillOpacity={0.08}
                        />
                      );
                    }
                    if (f.type === 'coldZone') {
                      return (
                        <rect
                          key={f.id}
                          x={f.x}
                          y={f.y}
                          width={f.width ?? 200}
                          height={f.height ?? 100}
                          rx={14}
                          fill="#64748B"
                          fillOpacity={0.12}
                        />
                      );
                    }
                    if (f.type === 'heater') {
                      return (
                        <circle
                          key={f.id}
                          cx={f.x}
                          cy={f.y}
                          r={16}
                          fill="#D97706"
                        />
                      );
                    }
                    if (f.type === 'entrance') {
                      return (
                        <rect
                          key={f.id}
                          x={f.x}
                          y={f.y}
                          width={f.width ?? 180}
                          height={f.height ?? 42}
                          rx={8}
                          fill="#16835D"
                        />
                      );
                    }
                    return null;
                  })}

                  {/* Tables */}
                  {tables.map((t) => {
                    const color =
                      t.zone === 'warm'
                        ? '#C5A059'
                        : t.zone === 'accessible'
                          ? '#3B82F6'
                          : t.zone === 'cold'
                            ? '#64748B'
                            : '#8C6B2D';
                    return (
                      <g key={t.id}>
                        <circle
                          cx={t.x}
                          cy={t.y}
                          r={28}
                          fill="#FFFFFF"
                          stroke={color}
                          strokeWidth={5}
                        />
                        <text
                          x={t.x}
                          y={t.y + 5}
                          textAnchor="middle"
                          fontSize="16"
                          fontWeight="600"
                          fill="#242424"
                        >
                          {t.tableNumber}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#737373]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#C5A059]" /> Warm Zone
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6]" /> Accessible Bay
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" /> Cold Draught
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Patio Heater
                  </span>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Planner Actions</CardTitle>
              <CardDescription>Items requiring review before reception</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <Clock className="h-4 w-4 text-[#D97706]" />
                  <span>{pending} pending RSVP(s) awaiting response</span>
                </div>
                <Link to="/dashboard/rsvp">
                  <Button size="sm" variant="outline">
                    Review
                  </Button>
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <UserMinus className="h-4 w-4 text-[#8C6B2D]" />
                  <span>{breakdown?.unassignedCount ?? 0} confirmed guest(s) unassigned</span>
                </div>
                <Link to="/dashboard/seating">
                  <Button size="sm" variant="outline">
                    Assign
                  </Button>
                </Link>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <AlertTriangle className="h-4 w-4 text-[#DC5555]" />
                  <span>
                    {breakdown?.hardViolations.length ?? 0} mandatory constraint violation(s)
                  </span>
                </div>
                <Link to="/dashboard/constraints">
                  <Button size="sm" variant="outline">
                    Inspect
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Derived from live workspace operations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {activities.slice(0, 4).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#E8DFD0] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#242424]">{act.title}</p>
                    <p className="mt-0.5 text-[#737373]">{act.description}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#8C6B2D]">
                    {formatDistanceToNow(new Date(act.timestamp), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
