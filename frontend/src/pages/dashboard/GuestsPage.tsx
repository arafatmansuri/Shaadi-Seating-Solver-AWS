import * as React from 'react';
import {
  Accessibility,
  ArrowUpDown,
  Download,
  Edit3,
  Flame,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ConfirmDialog, EmptyState } from '@/components/common/StatusFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { isBackendMode } from '@/config/env';
import { familiesApi, guestsApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails } from '@/store/useBackendSync';
import { useUiStore } from '@/store/useUiStore';
import { EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import type { AgeCategory, Guest, GuestCategory, RsvpStatus } from '@/types';
import {
  downloadCsvTemplate,
  exportGuestsToCsv,
  parseAndValidateGuestCsv,
} from '@/utils/exportHelpers';

const guestSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  familyName: z.string().min(2, 'Family group is required'),
  ageCategory: z.enum(['Child', 'Adult', 'Elderly']),
  category: z.enum([
    'Bride Family',
    'Groom Family',
    'VIP',
    'Close Friends',
    'Colleagues',
    'Vendors & Dignitaries',
  ]),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  rsvpStatus: z.enum(['Confirmed', 'Pending', 'Declined']),
  wheelchairRequired: z.boolean(),
  warmSeatingPreferred: z.boolean(),
  isVip: z.boolean(),
  specialNotes: z.string().optional(),
});

type GuestFormValues = z.infer<typeof guestSchema>;

const PAGE_SIZE = 15;

export function GuestsPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const addGuest = useWeddingStore((s) => s.addGuest);
  const updateGuest = useWeddingStore((s) => s.updateGuest);
  const deleteGuest = useWeddingStore((s) => s.deleteGuest);
  const bulkDeleteGuests = useWeddingStore((s) => s.bulkDeleteGuests);
  const bulkUpdateRsvp = useWeddingStore((s) => s.bulkUpdateRsvp);
  const importGuestsBulk = useWeddingStore((s) => s.importGuestsBulk);
  const addFamily = useWeddingStore((s) => s.addFamily);

  const globalSearch = useUiStore((s) => s.globalSearch);
  const role = useActiveEventRole(activeEventId);
  const canEditGuests = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;
  const [search, setSearch] = React.useState(globalSearch);
  React.useEffect(() => {
    if (globalSearch) setSearch(globalSearch);
  }, [globalSearch]);

  const [categoryFilter, setCategoryFilter] = React.useState('ALL');
  const [rsvpFilter, setRsvpFilter] = React.useState('ALL');
  const [tableFilter, setTableFilter] = React.useState('ALL');
  const [accessFilter, setAccessFilter] = React.useState('ALL');
  const [sortBy, setSortBy] = React.useState<'name' | 'family' | 'rsvp'>('name');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(1);

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingGuest, setEditingGuest] = React.useState<Guest | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Guest | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = React.useState(false);
  const [importErrors, setImportErrors] = React.useState<Array<{ row: number; message: string }>>(
    [],
  );

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const tablesById = React.useMemo(
    () => new Map((venue?.tables ?? []).map((t) => [t.id, t])),
    [venue],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GuestFormValues>({
    resolver: zodResolver(guestSchema),
  });

  const filtered = React.useMemo(() => {
    return guests
      .filter((g) => {
        const q = search.trim().toLowerCase();
        if (
          q &&
          !g.fullName.toLowerCase().includes(q) &&
          !g.familyName.toLowerCase().includes(q) &&
          !g.invitationCode.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (categoryFilter !== 'ALL' && g.category !== categoryFilter) return false;
        if (rsvpFilter !== 'ALL' && g.rsvpStatus !== rsvpFilter) return false;
        if (accessFilter === 'WHEELCHAIR' && !g.wheelchairRequired) return false;
        if (accessFilter === 'WARM' && !g.warmSeatingPreferred) return false;
        if (tableFilter === 'UNASSIGNED' && assignments[g.id]) return false;
        if (
          tableFilter !== 'ALL' &&
          tableFilter !== 'UNASSIGNED' &&
          assignments[g.id]?.tableId !== tableFilter
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const factor = sortDir === 'asc' ? 1 : -1;
        if (sortBy === 'family') return a.familyName.localeCompare(b.familyName) * factor;
        if (sortBy === 'rsvp') return a.rsvpStatus.localeCompare(b.rsvpStatus) * factor;
        return a.fullName.localeCompare(b.fullName) * factor;
      });
  }, [
    guests,
    search,
    categoryFilter,
    rsvpFilter,
    accessFilter,
    tableFilter,
    assignments,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openAddGuest = () => {
    setEditingGuest(null);
    reset({
      fullName: '',
      familyName: families[0]?.name ?? 'Mehra Family',
      ageCategory: 'Adult',
      category: 'Bride Family',
      email: '',
      phone: '',
      rsvpStatus: 'Confirmed',
      wheelchairRequired: false,
      warmSeatingPreferred: false,
      isVip: false,
      specialNotes: '',
    });
    setFormOpen(true);
  };

  const openEditGuest = (g: Guest) => {
    setEditingGuest(g);
    reset({
      fullName: g.fullName,
      familyName: g.familyName,
      ageCategory: g.ageCategory,
      category: g.category,
      email: g.email ?? '',
      phone: g.phone ?? '',
      rsvpStatus: g.rsvpStatus,
      wheelchairRequired: g.wheelchairRequired,
      warmSeatingPreferred: g.warmSeatingPreferred,
      isVip: g.isVip,
      specialNotes: g.specialNotes ?? '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: GuestFormValues) => {
    const familySide =
      values.category === 'Groom Family'
        ? 'Groom'
        : values.category === 'Bride Family'
          ? 'Bride'
          : 'Mutual';

    if (!isBackendMode()) {
      let matchedFamily = families.find(
        (f) => f.name.toLowerCase() === values.familyName.trim().toLowerCase(),
      );
      if (!matchedFamily) {
        matchedFamily = addFamily({
          name: values.familyName.trim(),
          side: familySide,
          prioritizeTogether: true,
          allowAdjacentSplit: true,
        });
      }

      if (editingGuest) {
        updateGuest(editingGuest.id, {
          ...values,
          familyId: matchedFamily.id,
          familyName: matchedFamily.name,
          email: values.email || undefined,
        });
        toast.success(`Updated guest "${values.fullName}"`);
      } else {
        const res = addGuest({
          fullName: values.fullName.trim(),
          familyId: matchedFamily.id,
          familyName: matchedFamily.name,
          ageCategory: values.ageCategory as AgeCategory,
          category: values.category as GuestCategory,
          email: values.email || undefined,
          phone: values.phone || undefined,
          rsvpStatus: values.rsvpStatus as RsvpStatus,
          wheelchairRequired: values.wheelchairRequired,
          warmSeatingPreferred: values.warmSeatingPreferred,
          isVip: values.isVip,
          preferredCompanions: [],
          avoidGuestIds: [],
          specialNotes: values.specialNotes,
        });
        if (!res.ok) {
          toast.error(res.error ?? 'Could not add guest');
          return;
        }
        toast.success(`Added guest "${values.fullName}"`);
      }
      setFormOpen(false);
      return;
    }

    try {
      let matchedFamily = families.find(
        (f) => f.name.toLowerCase() === values.familyName.trim().toLowerCase(),
      );
      if (!matchedFamily) {
        matchedFamily = await familiesApi.create(activeEventId, {
          name: values.familyName.trim(),
          side: familySide,
          prioritizeTogether: true,
          allowAdjacentSplit: true,
        });
      }

      if (editingGuest) {
        await guestsApi.update(activeEventId, editingGuest.id, {
          ...values,
          familyId: matchedFamily.id,
          familyName: matchedFamily.name,
          email: values.email || undefined,
        });
        toast.success(`Updated guest "${values.fullName}"`);
      } else {
        await guestsApi.create(activeEventId, {
          fullName: values.fullName.trim(),
          familyId: matchedFamily.id,
          familyName: matchedFamily.name,
          invitationCode: '',
          ageCategory: values.ageCategory as AgeCategory,
          category: values.category as GuestCategory,
          email: values.email || undefined,
          phone: values.phone || undefined,
          rsvpStatus: values.rsvpStatus as RsvpStatus,
          wheelchairRequired: values.wheelchairRequired,
          warmSeatingPreferred: values.warmSeatingPreferred,
          isVip: values.isVip,
          preferredCompanions: [],
          avoidGuestIds: [],
          specialNotes: values.specialNotes,
          checkedIn: false,
        });
        toast.success(`Added guest "${values.fullName}"`);
      }
      await refreshBackendEventDetails(activeEventId);
      setFormOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save guest');
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const existingIds = new Set(guests.map((g) => g.id));
      const result = parseAndValidateGuestCsv(text, activeEventId, existingIds);
      if (result.errors.length > 0) {
        setImportErrors(result.errors);
      }
      if (result.validGuests.length > 0) {
        if (!isBackendMode()) {
          importGuestsBulk(result.validGuests);
          toast.success(`Imported ${result.validGuests.length} guest(s) from CSV`);
        } else {
          void guestsApi
            .importBulk(activeEventId, result.validGuests)
            .then(async (res) => {
              await refreshBackendEventDetails(activeEventId);
              toast.success(`Imported ${res.importedCount} guest(s) to server`);
            })
            .catch((err: unknown) =>
              toast.error(err instanceof Error ? err.message : 'CSV import failed'),
            );
        }
      } else if (result.errors.length > 0) {
        toast.error('CSV import failed validation. Inspect row errors.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleSelectAllPage = () => {
    const next = new Set(selectedIds);
    const allSelected = pageItems.every((g) => next.has(g.id));
    if (allSelected) {
      for (const g of pageItems) next.delete(g.id);
    } else {
      for (const g of pageItems) next.add(g.id);
    }
    setSelectedIds(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Guest Directory</h1>
          <p className="text-sm text-[#737373]">
            {guests.length} total guests • {filtered.length} matching current filters
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={downloadCsvTemplate}>
            <Download className="h-3.5 w-3.5" />
            CSV Template
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleCsvUpload}
          />
          <Button variant="outline" size="sm" onClick={() => exportGuestsToCsv(guests)}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          {canEditGuests && (
            <Button size="sm" onClick={openAddGuest}>
              <Plus className="h-3.5 w-3.5" />
              Add Guest
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#737373]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, family, invitation code..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Categories</option>
            <option value="Bride Family">Bride Family</option>
            <option value="Groom Family">Groom Family</option>
            <option value="VIP">VIP</option>
            <option value="Close Friends">Close Friends</option>
            <option value="Colleagues">Colleagues</option>
            <option value="Vendors & Dignitaries">Vendors &amp; Dignitaries</option>
          </Select>
          <Select
            aria-label="Filter by RSVP"
            value={rsvpFilter}
            onChange={(e) => {
              setRsvpFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All RSVPs</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Declined">Declined</option>
          </Select>
          <Select
            aria-label="Filter by accessibility or table"
            value={accessFilter}
            onChange={(e) => {
              setAccessFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Requirements</option>
            <option value="WHEELCHAIR">Wheelchair Required</option>
            <option value="WARM">Warm Seating Preferred</option>
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by assigned table"
              value={tableFilter}
              onChange={(e) => {
                setTableFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 w-44 text-xs"
            >
              <option value="ALL">All Tables</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              {(venue?.tables ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          {canEditGuests && selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#8C6B2D]">
                {selectedIds.size} selected
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const ids = Array.from(selectedIds);
                  if (!isBackendMode()) {
                    bulkUpdateRsvp(ids, 'Confirmed');
                    setSelectedIds(new Set());
                    toast.success('Updated selected guests to Confirmed');
                    return;
                  }
                  void guestsApi
                    .bulkRsvp(activeEventId, ids, 'Confirmed')
                    .then(async (res) => {
                      await refreshBackendEventDetails(activeEventId);
                      setSelectedIds(new Set());
                      toast.success(`Updated ${res.updatedCount} guest(s) to Confirmed`);
                    })
                    .catch((err: unknown) =>
                      toast.error(err instanceof Error ? err.message : 'Bulk RSVP failed'),
                    );
                }}
              >
                Mark Confirmed
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const ids = Array.from(selectedIds);
                  if (!isBackendMode()) {
                    bulkUpdateRsvp(ids, 'Declined');
                    setSelectedIds(new Set());
                    toast.success('Updated selected guests to Declined');
                    return;
                  }
                  void guestsApi
                    .bulkRsvp(activeEventId, ids, 'Declined')
                    .then(async (res) => {
                      await refreshBackendEventDetails(activeEventId);
                      setSelectedIds(new Set());
                      toast.success(`Updated ${res.updatedCount} guest(s) to Declined`);
                    })
                    .catch((err: unknown) =>
                      toast.error(err instanceof Error ? err.message : 'Bulk RSVP failed'),
                    );
                }}
              >
                Mark Declined
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setBulkDeleteConfirm(true)}
              >
                Delete Selected
              </Button>
            </div>
          )}
        </div>
      </Card>

      {pageItems.length === 0 ? (
        <EmptyState
          title="No guests found"
          description="Adjust your search or filter criteria, or add a new guest."
          actionLabel="Add Guest"
          onAction={openAddGuest}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#E8DFD0] bg-[#FAF8F3] text-xs uppercase text-[#737373]">
                <tr>
                  <th className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all guests on page"
                      checked={pageItems.length > 0 && pageItems.every((g) => selectedIds.has(g.id))}
                      onChange={toggleSelectAllPage}
                      className="h-4 w-4 accent-[#C5A059]"
                    />
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold hover:text-[#242424]"
                      onClick={() => {
                        setSortBy('name');
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                      }}
                    >
                      Guest Name <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold hover:text-[#242424]"
                      onClick={() => {
                        setSortBy('family');
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                      }}
                    >
                      Family <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3">Age</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold hover:text-[#242424]"
                      onClick={() => {
                        setSortBy('rsvp');
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                      }}
                    >
                      RSVP <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3">Table</th>
                  <th className="px-3 py-3">Access</th>
                  <th className="px-3 py-3">Warm</th>
                  <th className="px-3 py-3">Check-in</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD0]">
                {pageItems.map((g) => {
                  const assign = assignments[g.id];
                  const tbl = assign ? tablesById.get(assign.tableId) : undefined;
                  return (
                    <tr key={g.id} className="hover:bg-[#FAF8F3]/70">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${g.fullName}`}
                          checked={selectedIds.has(g.id)}
                          onChange={() => {
                            const next = new Set(selectedIds);
                            if (next.has(g.id)) next.delete(g.id);
                            else next.add(g.id);
                            setSelectedIds(next);
                          }}
                          className="h-4 w-4 accent-[#C5A059]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-[#242424]">{g.fullName}</span>
                          {g.isVip && <Badge className="text-[10px] px-1.5 py-0">VIP</Badge>}
                        </div>
                        <span className="font-mono text-[11px] text-[#737373]">
                          {g.invitationCode}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs">{g.familyName}</td>
                      <td className="px-3 py-2.5 text-xs">{g.ageCategory}</td>
                      <td className="px-3 py-2.5 text-xs">{g.category}</td>
                      <td className="px-3 py-2.5">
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
                      </td>
                      <td className="px-3 py-2.5 text-xs font-medium">
                        {tbl ? `${tbl.name} (#${assign.seatNumber})` : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {g.wheelchairRequired ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[#2563EB]">
                            <Accessibility className="h-3.5 w-3.5" /> Yes
                          </span>
                        ) : (
                          <span className="text-xs text-[#737373]">No</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {g.warmSeatingPreferred ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[#8C6B2D]">
                            <Flame className="h-3.5 w-3.5" /> Warm
                          </span>
                        ) : (
                          <span className="text-xs text-[#737373]">Std</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant={g.checkedIn ? 'success' : 'muted'}>
                          {g.checkedIn ? 'Checked In' : 'Pending'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit ${g.fullName}`}
                            onClick={() => openEditGuest(g)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${g.fullName}`}
                            onClick={() => setDeleteTarget(g)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#DC5555]" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#E8DFD0] px-4 py-3 text-xs text-[#737373]">
            <span>
              Page {currentPage} of {totalPages} ({filtered.length} guests)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Add/Edit Guest Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogHeader>
          <DialogTitle>{editingGuest ? 'Edit Guest' : 'Add New Guest'}</DialogTitle>
          <DialogDescription>
            Specify family membership, RSVP status, accessibility, and winter comfort needs.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="g-name">Full Name</Label>
              <Input id="g-name" {...register('fullName')} />
              {errors.fullName && <p className="text-xs text-[#DC5555]">{errors.fullName.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="g-family">Family Group</Label>
              <Input id="g-family" list="family-options" {...register('familyName')} />
              <datalist id="family-options">
                {families.map((f) => (
                  <option key={f.id} value={f.name} />
                ))}
              </datalist>
              {errors.familyName && (
                <p className="text-xs text-[#DC5555]">{errors.familyName.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="g-age">Age Category</Label>
              <Select id="g-age" {...register('ageCategory')}>
                <option value="Child">Child</option>
                <option value="Adult">Adult</option>
                <option value="Elderly">Elderly</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="g-cat">Guest Category</Label>
              <Select id="g-cat" {...register('category')}>
                <option value="Bride Family">Bride Family</option>
                <option value="Groom Family">Groom Family</option>
                <option value="VIP">VIP</option>
                <option value="Close Friends">Close Friends</option>
                <option value="Colleagues">Colleagues</option>
                <option value="Vendors & Dignitaries">Vendors &amp; Dignitaries</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="g-rsvp">RSVP Status</Label>
              <Select id="g-rsvp" {...register('rsvpStatus')}>
                <option value="Confirmed">Confirmed</option>
                <option value="Pending">Pending</option>
                <option value="Declined">Declined</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="g-email">Email (Optional)</Label>
              <Input id="g-email" type="email" {...register('email')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="g-phone">Phone (Optional)</Label>
              <Input id="g-phone" {...register('phone')} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-3 text-xs">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#C5A059]"
                {...register('wheelchairRequired')}
              />
              Wheelchair Access
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#C5A059]"
                {...register('warmSeatingPreferred')}
              />
              Warm Seating
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" className="h-4 w-4 accent-[#C5A059]" {...register('isVip')} />
              VIP Guest
            </label>
          </div>

          <div className="space-y-1">
            <Label htmlFor="g-notes">Special Notes</Label>
            <Textarea id="g-notes" {...register('specialNotes')} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingGuest ? 'Save Guest' : 'Add Guest'}</Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* CSV Validation Errors Dialog */}
      <Dialog open={importErrors.length > 0} onOpenChange={() => setImportErrors([])}>
        <DialogHeader>
          <DialogTitle>CSV Import Validation Diagnostics</DialogTitle>
          <DialogDescription>
            Review the rows that failed validation and correct them before re-importing.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
          {importErrors.map((err, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[#DC5555]/30 bg-[#DC5555]/5 px-3 py-2 text-[#DC5555]"
            >
              <strong>Row {err.row}:</strong> {err.message}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button onClick={() => setImportErrors([])}>Close</Button>
        </DialogFooter>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete Guest?"
        description={`Remove ${deleteTarget?.fullName} from the guest list and clear any assigned seat?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          if (!isBackendMode()) {
            deleteGuest(deleteTarget.id);
            toast.success(`Removed "${deleteTarget.fullName}"`);
            return;
          }
          void guestsApi
            .remove(activeEventId, deleteTarget.id)
            .then(async () => {
              await refreshBackendEventDetails(activeEventId);
              toast.success(`Removed "${deleteTarget.fullName}"`);
            })
            .catch((err: unknown) =>
              toast.error(err instanceof Error ? err.message : 'Failed to delete guest'),
            );
        }}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onOpenChange={setBulkDeleteConfirm}
        title={`Delete ${selectedIds.size} Guest(s)?`}
        description="Selected guests and their seating assignments will be permanently removed."
        confirmLabel="Delete Selected"
        destructive
        onConfirm={() => {
          const ids = Array.from(selectedIds);
          if (!isBackendMode()) {
            bulkDeleteGuests(ids);
            setSelectedIds(new Set());
            toast.success('Deleted selected guests');
            return;
          }
          void guestsApi
            .bulkDelete(activeEventId, ids)
            .then(async (res) => {
              await refreshBackendEventDetails(activeEventId);
              setSelectedIds(new Set());
              toast.success(`Deleted ${res.deletedCount} guest(s)`);
            })
            .catch((err: unknown) =>
              toast.error(err instanceof Error ? err.message : 'Bulk delete failed'),
            );
        }}
      />
    </div>
  );
}
