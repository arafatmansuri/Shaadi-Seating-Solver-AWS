import * as React from 'react';
import { AlertTriangle, Plus, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { isBackendMode } from '@/config/env';
import { familiesApi, guestsApi } from '@/services/api/awsServices';
import { useActiveEventRole } from '@/store/useAuthStore';
import { refreshBackendEventDetails } from '@/store/useBackendSync';
import { EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import type { FamilyGroup } from '@/types';

export function FamiliesPage() {
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const families = useWeddingStore((s) => s.familiesByEvent[activeEventId] ?? EMPTY_LIST);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const addFamily = useWeddingStore((s) => s.addFamily);
  const updateFamily = useWeddingStore((s) => s.updateFamily);
  const moveGuestToFamily = useWeddingStore((s) => s.moveGuestToFamily);
  const role = useActiveEventRole(activeEventId);
  const canManageFamilies = !isBackendMode() || role === 'ADMIN' || role === 'HOST' || role === null;

  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState('');
  const [newSide, setNewSide] = React.useState<'Bride' | 'Groom' | 'Mutual'>('Bride');
  const [inspectFamily, setInspectFamily] = React.useState<FamilyGroup | null>(null);

  const tablesById = React.useMemo(
    () => new Map((venue?.tables ?? []).map((t) => [t.id, t])),
    [venue],
  );
  const maxTableCapacity = React.useMemo(
    () => Math.max(10, ...(venue?.tables ?? []).map((t) => t.capacity)),
    [venue],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (!isBackendMode()) {
      addFamily({
        name: newName.trim(),
        side: newSide,
        prioritizeTogether: true,
        allowAdjacentSplit: true,
      });
      toast.success(`Created "${newName.trim()}"`);
      setNewName('');
      setCreateOpen(false);
      return;
    }

    try {
      await familiesApi.create(activeEventId, {
        name: newName.trim(),
        side: newSide,
        prioritizeTogether: true,
        allowAdjacentSplit: true,
      });
      await refreshBackendEventDetails(activeEventId);
      toast.success(`Created "${newName.trim()}"`);
      setNewName('');
      setCreateOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create family group');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#242424]">Family Groups</h1>
          <p className="text-sm text-[#737373]">
            Coordinate family cohesion, detect oversized groups, and move members between families.
          </p>
        </div>
        {canManageFamilies && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Family Group
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {families.map((fam) => {
          const members = guests.filter((g) => g.familyId === fam.id);
          const confirmed = members.filter((g) => g.rsvpStatus === 'Confirmed').length;
          const pending = members.filter((g) => g.rsvpStatus === 'Pending').length;
          const assignedTables = Array.from(
            new Set(
              members
                .map((m) => assignments[m.id]?.tableId)
                .filter((tid): tid is string => Boolean(tid))
                .map((tid) => tablesById.get(tid)?.name ?? tid),
            ),
          );
          const exceedsSingleTable = confirmed > maxTableCapacity;

          return (
            <Card key={fam.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <UsersRound className="h-4 w-4 text-[#8C6B2D]" />
                      {fam.name}
                    </CardTitle>
                    <CardDescription>{fam.side} Side</CardDescription>
                  </div>
                  <Badge variant="outline">{members.length} members</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F3] p-2.5 text-center">
                  <div>
                    <p className="text-[#737373]">Confirmed</p>
                    <p className="font-semibold text-[#16835D] tabular-nums">{confirmed}</p>
                  </div>
                  <div>
                    <p className="text-[#737373]">Pending</p>
                    <p className="font-semibold text-[#D97706] tabular-nums">{pending}</p>
                  </div>
                  <div>
                    <p className="text-[#737373]">Tables</p>
                    <p className="font-semibold tabular-nums">{assignedTables.length}</p>
                  </div>
                </div>

                {exceedsSingleTable && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 p-2.5 text-[#B45309]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Exceeds single table capacity ({confirmed} &gt; {maxTableCapacity}). Enable
                      adjacent table splitting.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-1">
                  {assignedTables.length > 0 ? (
                    assignedTables.map((tName) => (
                      <Badge key={tName} variant="muted">
                        {tName}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-[#737373]">Not assigned yet</span>
                  )}
                </div>

                <div className="space-y-2 border-t border-[#E8DFD0] pt-2.5">
                  <div className="flex items-center justify-between">
                    <span>Prioritize sitting together</span>
                    <Switch
                      checked={fam.prioritizeTogether}
                      aria-label={`Prioritize together for ${fam.name}`}
                      onCheckedChange={(checked) => {
                        if (!isBackendMode()) {
                          updateFamily(fam.id, { prioritizeTogether: checked });
                          return;
                        }
                        void familiesApi
                          .update(activeEventId, fam.id, { prioritizeTogether: checked })
                          .then(() => refreshBackendEventDetails(activeEventId))
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          );
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Allow adjacent split if oversized</span>
                    <Switch
                      checked={fam.allowAdjacentSplit}
                      aria-label={`Allow adjacent split for ${fam.name}`}
                      onCheckedChange={(checked) => {
                        if (!isBackendMode()) {
                          updateFamily(fam.id, { allowAdjacentSplit: checked });
                          return;
                        }
                        void familiesApi
                          .update(activeEventId, fam.id, { allowAdjacentSplit: checked })
                          .then(() => refreshBackendEventDetails(activeEventId))
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          );
                      }}
                    />
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => setInspectFamily(fam)}
                >
                  Manage Members ({members.length})
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Create Family Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogHeader>
          <DialogTitle>Create Family Group</DialogTitle>
          <DialogDescription>Group relatives to prioritize shared table placement.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fam-name">Family Name</Label>
            <Input
              id="fam-name"
              placeholder="e.g. Joshi Extended Family"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fam-side">Side</Label>
            <Select
              id="fam-side"
              value={newSide}
              onChange={(e) => setNewSide(e.target.value as 'Bride' | 'Groom' | 'Mutual')}
            >
              <option value="Bride">Bride</option>
              <option value="Groom">Groom</option>
              <option value="Mutual">Mutual</option>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Group</Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Inspect & Move Members Dialog */}
      <Dialog open={Boolean(inspectFamily)} onOpenChange={() => setInspectFamily(null)}>
        <DialogHeader>
          <DialogTitle>{inspectFamily?.name}</DialogTitle>
          <DialogDescription>
            View members, assigned tables, or move a guest to another family group.
          </DialogDescription>
        </DialogHeader>
        {inspectFamily && (
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {guests
              .filter((g) => g.familyId === inspectFamily.id)
              .map((m) => {
                const tbl = assignments[m.id]
                  ? tablesById.get(assignments[m.id].tableId)?.name
                  : 'Unassigned';
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] p-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#242424]">{m.fullName}</p>
                      <p className="text-[#737373]">
                        {m.ageCategory} • {m.rsvpStatus} • {tbl}
                      </p>
                    </div>
                    <Select
                      aria-label={`Move ${m.fullName} to family`}
                      value={m.familyId}
                      onChange={(e) => {
                        const targetFamilyId = e.target.value;
                        if (!isBackendMode()) {
                          moveGuestToFamily(m.id, targetFamilyId);
                          toast.success(`Moved ${m.fullName} to selected family`);
                          return;
                        }
                        void guestsApi
                          .update(activeEventId, m.id, { familyId: targetFamilyId })
                          .then(async () => {
                            await refreshBackendEventDetails(activeEventId);
                            toast.success(`Moved ${m.fullName} to selected family`);
                          })
                          .catch((err: unknown) =>
                            toast.error(err instanceof Error ? err.message : 'Move failed'),
                          );
                      }}
                      className="h-8 w-40 text-xs"
                    >
                      {families.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
          </div>
        )}
      </Dialog>
    </div>
  );
}
