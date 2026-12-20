import * as React from 'react';
import {
  Calendar,
  Check,
  Copy,
  Edit3,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ConfirmDialog, EmptyState } from '@/components/common/StatusFeedback';
import { TeamAccessDialog } from '@/components/events/TeamAccessDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { isBackendMode } from '@/config/env';
import { eventsApi } from '@/services/api/awsServices';
import { refreshBackendEvents } from '@/store/useBackendSync';
import { useAuthStore } from '@/store/useAuthStore';
import { useWeddingStore } from '@/store/useWeddingStore';
import type { EventStatus, EventType, WeddingEvent } from '@/types';

const eventSchema = z.object({
  name: z.string().min(2, 'Event name is required'),
  coupleTitle: z.string().min(2, 'Couple or event title is required'),
  date: z.string().min(1, 'Event date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  venueName: z.string().min(2, 'Venue name is required'),
  venueAddress: z.string().min(2, 'Venue address is required'),
  eventType: z.enum(['Winter Reception', 'Sangeet Gala', 'Wedding Ceremony', 'Mehendi Luncheon']),
  expectedGuestCount: z.coerce.number().min(10).max(2000),
  totalTables: z.coerce.number().min(1).max(100),
  status: z.enum(['Planning', 'Active', 'Completed', 'Archived']),
  notes: z.string().default(''),
});

type EventFormValues = z.infer<typeof eventSchema>;

export function EventsPage() {
  const events = useWeddingStore((s) => s.events);
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guestsByEvent = useWeddingStore((s) => s.guestsByEvent);
  const setActiveEvent = useWeddingStore((s) => s.setActiveEvent);
  const addEvent = useWeddingStore((s) => s.addEvent);
  const updateEvent = useWeddingStore((s) => s.updateEvent);
  const duplicateEvent = useWeddingStore((s) => s.duplicateEvent);
  const deleteEvent = useWeddingStore((s) => s.deleteEvent);

  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingEvent, setEditingEvent] = React.useState<WeddingEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WeddingEvent | null>(null);
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [joinCode, setJoinCode] = React.useState('');
  const [teamTarget, setTeamTarget] = React.useState<WeddingEvent | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const memberships = useAuthStore((s) => s.memberships);
  const backendMode = isBackendMode();

  const isAdminForEvent = (eventId: string) => {
    if (!backendMode) return true;
    const m = memberships.find((item) => item.event.id === eventId);
    return !m || m.role === 'ADMIN';
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
  });

  const openCreate = () => {
    setEditingEvent(null);
    reset({
      name: '',
      coupleTitle: '',
      date: '2026-12-22',
      startTime: '19:00',
      venueName: '',
      venueAddress: '',
      eventType: 'Winter Reception',
      expectedGuestCount: 300,
      totalTables: 30,
      status: 'Planning',
      notes: '',
    });
    setDialogOpen(true);
  };

  const openEdit = (ev: WeddingEvent) => {
    setEditingEvent(ev);
    reset({
      name: ev.name,
      coupleTitle: ev.coupleTitle,
      date: ev.date,
      startTime: ev.startTime,
      venueName: ev.venueName,
      venueAddress: ev.venueAddress,
      eventType: ev.eventType,
      expectedGuestCount: ev.expectedGuestCount,
      totalTables: ev.totalTables,
      status: ev.status,
      notes: ev.notes,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values: EventFormValues) => {
    if (!backendMode) {
      if (editingEvent) {
        updateEvent(editingEvent.id, values);
        toast.success(`Updated "${values.name}"`);
      } else {
        addEvent({
          ...values,
          eventType: values.eventType as EventType,
          status: values.status as EventStatus,
        });
        toast.success(`Created and activated "${values.name}"`);
      }
      setDialogOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      if (editingEvent) {
        await eventsApi.update(editingEvent.id, values);
        toast.success(`Updated "${values.name}"`);
      } else {
        const res = await eventsApi.create({
          ...values,
          eventType: values.eventType as EventType,
          status: values.status as EventStatus,
        });
        setActiveEvent(res.event.id);
        const hostCode = res.joinCodes.find((c) => c.role === 'HOST')?.code;
        toast.success(
          hostCode
            ? `Created "${values.name}". HOST join code: ${hostCode}`
            : `Created and activated "${values.name}"`,
        );
      }
      await refreshBackendEvents();
      setDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setSubmitting(true);
    try {
      const res = await eventsApi.joinByCode(joinCode.trim());
      toast.success(`Joined "${res.event.name}" as ${res.role}`);
      setJoinCode('');
      setJoinOpen(false);
      await refreshBackendEvents();
      setActiveEvent(res.event.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to join event');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = events.filter((ev) => {
    const matchesSearch =
      !search.trim() ||
      ev.name.toLowerCase().includes(search.toLowerCase()) ||
      ev.coupleTitle.toLowerCase().includes(search.toLowerCase()) ||
      ev.venueName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || ev.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Event Management</h1>
          <p className="text-sm text-[#737373]">
            Manage multiple independent wedding functions and switch the active planning workspace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {backendMode && (
            <Button variant="outline" onClick={() => setJoinOpen(true)}>
              Join by Code
            </Button>
          )}
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Event
          </Button>
        </div>
      </div>

      {/* Filters & View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E8DFD0] bg-white p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737373]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events, couples, venues..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-40"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Planning">Planning</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </Select>
        </div>

        <div className="inline-flex rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              viewMode === 'grid' ? 'bg-white shadow-sm text-[#242424]' : 'text-[#737373]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              viewMode === 'list' ? 'bg-white shadow-sm text-[#242424]' : 'text-[#737373]'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No events match your filters"
          description="Try clearing your search or create a new wedding celebration event."
          actionLabel="Create Event"
          onAction={openCreate}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((ev) => {
            const isActive = ev.id === activeEventId;
            const guestCount = guestsByEvent[ev.id]?.length ?? 0;
            return (
              <Card
                key={ev.id}
                className={isActive ? 'border-[#C5A059] ring-1 ring-[#C5A059]/30' : ''}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={ev.status === 'Active' ? 'success' : 'default'}>
                          {ev.status}
                        </Badge>
                        <Badge variant="outline">{ev.eventType}</Badge>
                        {isActive && <Badge variant="charcoal">Active Workspace</Badge>}
                      </div>
                      <CardTitle className="mt-2.5 text-lg">{ev.name}</CardTitle>
                      <CardDescription>{ev.coupleTitle}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="space-y-1.5 text-xs text-[#737373]">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[#8C6B2D]" />
                      {ev.date} at {ev.startTime}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[#8C6B2D]" />
                      {ev.venueName} — {ev.venueAddress}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F3] p-3 text-center text-xs">
                    <div>
                      <p className="text-[#737373]">Registered</p>
                      <p className="font-semibold tabular-nums">{guestCount}</p>
                    </div>
                    <div>
                      <p className="text-[#737373]">Expected</p>
                      <p className="font-semibold tabular-nums">{ev.expectedGuestCount}</p>
                    </div>
                    <div>
                      <p className="text-[#737373]">Tables</p>
                      <p className="font-semibold tabular-nums">{ev.totalTables}</p>
                    </div>
                  </div>

                  {ev.notes && <p className="text-xs text-[#737373]">{ev.notes}</p>}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <Button
                      size="sm"
                      variant={isActive ? 'success' : 'default'}
                      onClick={() => {
                        setActiveEvent(ev.id);
                        toast.success(`Switched active event to "${ev.name}"`);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isActive ? 'Selected' : 'Select Event'}
                    </Button>
                    <div className="flex gap-1.5">
                      {backendMode && isAdminForEvent(ev.id) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setTeamTarget(ev)}
                          aria-label="Manage team and join codes"
                        >
                          Team
                        </Button>
                      )}
                      {isAdminForEvent(ev.id) && (
                      <Button size="sm" variant="outline" onClick={() => openEdit(ev)} aria-label="Edit event">
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      )}
                      {isAdminForEvent(ev.id) && (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label="Duplicate event"
                        onClick={() => {
                          if (!backendMode) {
                            duplicateEvent(ev.id);
                            toast.success(`Duplicated "${ev.name}"`);
                            return;
                          }
                          void eventsApi
                            .duplicate(ev.id)
                            .then(async (res) => {
                              await refreshBackendEvents();
                              setActiveEvent(res.event.id);
                              toast.success(`Duplicated "${ev.name}"`);
                            })
                            .catch((err: unknown) =>
                              toast.error(err instanceof Error ? err.message : 'Duplicate failed'),
                            );
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label="Delete event"
                        disabled={events.length <= 1}
                        onClick={() => setDeleteTarget(ev)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#DC5555]" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E8DFD0] bg-[#FAF8F3] text-xs uppercase text-[#737373]">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Venue</th>
                <th className="px-4 py-3">Capacity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD0]">
              {filtered.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#FAF8F3]/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{ev.name}</p>
                    <p className="text-xs text-[#737373]">{ev.coupleTitle}</p>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {ev.date} • {ev.startTime}
                  </td>
                  <td className="px-4 py-3 text-xs">{ev.venueName}</td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {ev.expectedGuestCount} guests / {ev.totalTables} tables
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={ev.status === 'Active' ? 'success' : 'default'}>
                      {ev.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => setActiveEvent(ev.id)}>
                        {ev.id === activeEventId ? 'Active' : 'Select'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openEdit(ev)}>
                        Edit
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create/Edit Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader>
          <DialogTitle>{editingEvent ? 'Edit Event' : 'Create Wedding Event'}</DialogTitle>
          <DialogDescription>
            Configure event schedule, venue capacity, and metadata.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="ev-name">Event Name</Label>
              <Input id="ev-name" {...register('name')} />
              {errors.name && <p className="text-xs text-[#DC5555]">{errors.name.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-couple">Couple / Event Title</Label>
              <Input id="ev-couple" {...register('coupleTitle')} />
              {errors.coupleTitle && (
                <p className="text-xs text-[#DC5555]">{errors.coupleTitle.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="ev-date">Date</Label>
              <Input id="ev-date" type="date" {...register('date')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-time">Start Time</Label>
              <Input id="ev-time" type="time" {...register('startTime')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-type">Event Type</Label>
              <Select id="ev-type" {...register('eventType')}>
                <option value="Winter Reception">Winter Reception</option>
                <option value="Sangeet Gala">Sangeet Gala</option>
                <option value="Wedding Ceremony">Wedding Ceremony</option>
                <option value="Mehendi Luncheon">Mehendi Luncheon</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="ev-venue">Venue Name</Label>
              <Input id="ev-venue" {...register('venueName')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-addr">Venue Address</Label>
              <Input id="ev-addr" {...register('venueAddress')} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="ev-guests">Expected Guests</Label>
              <Input id="ev-guests" type="number" {...register('expectedGuestCount')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-tables">Total Tables</Label>
              <Input id="ev-tables" type="number" {...register('totalTables')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ev-status">Status</Label>
              <Select id="ev-status" {...register('status')}>
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="ev-notes">Event Notes</Label>
            <Textarea id="ev-notes" {...register('notes')} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingEvent ? 'Save Changes' : 'Create Event'}</Button>
          </DialogFooter>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete Event?"
        description={`Are you sure you want to remove "${deleteTarget?.name}"? Its local guest and venue records will be deleted.`}
        confirmLabel="Delete Event"
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          if (!backendMode) {
            deleteEvent(deleteTarget.id);
            toast.success(`Deleted "${deleteTarget.name}"`);
            return;
          }
          void eventsApi
            .remove(deleteTarget.id)
            .then(async (res) => {
              await refreshBackendEvents();
              toast.success(
                res.archived
                  ? `Archived "${deleteTarget.name}" (contains guests or plans)`
                  : `Deleted "${deleteTarget.name}"`,
              );
            })
            .catch((err: unknown) => {
              toast.error(err instanceof Error ? err.message : 'Failed to delete event');
            });
        }}
      />

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogHeader>
          <DialogTitle>Join Event with Code</DialogTitle>
          <DialogDescription>
            Enter a HOST or STAFF invitation code shared by the event administrator.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleJoinSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="join-event-code">Join Code</Label>
            <Input
              id="join-event-code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setJoinOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Joining...' : 'Join Event'}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <TeamAccessDialog
        open={Boolean(teamTarget)}
        onOpenChange={(open) => {
          if (!open) setTeamTarget(null);
        }}
        eventId={teamTarget?.id ?? null}
        eventName={teamTarget?.name ?? ''}
      />
    </div>
  );
}
