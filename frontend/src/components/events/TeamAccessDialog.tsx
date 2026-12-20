import * as React from 'react';
import { Copy, KeyRound, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';
import { eventsApi } from '@/services/api/awsServices';

interface TeamAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string | null;
  eventName: string;
}

export function TeamAccessDialog({
  open,
  onOpenChange,
  eventId,
  eventName,
}: TeamAccessDialogProps) {
  const [members, setMembers] = React.useState<
    Array<{
      user: { id: string; fullName: string | null; email: string | null };
      role: 'ADMIN' | 'HOST' | 'STAFF';
      joinedAt: string;
    }>
  >([]);
  const [codes, setCodes] = React.useState<
    Array<{
      id: string;
      role: 'HOST' | 'STAFF';
      expiresAt: string;
      isActive: boolean;
      maskedIdentifier: string;
    }>
  >([]);
  const [newRole, setNewRole] = React.useState<'HOST' | 'STAFF'>('HOST');
  const [freshCode, setFreshCode] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const [m, c] = await Promise.all([
        eventsApi.listMembers(eventId),
        eventsApi.listJoinCodes(eventId),
      ]);
      setMembers(m);
      setCodes(c);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to load team access data');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  React.useEffect(() => {
    if (open && eventId) {
      setFreshCode(null);
      void loadData();
    }
  }, [open, eventId, loadData]);

  const handleGenerateCode = async () => {
    if (!eventId) return;
    try {
      const res = await eventsApi.createJoinCode(eventId, newRole);
      setFreshCode(res.code);
      toast.success(`Generated ${newRole} join code (shown once)`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate join code');
    }
  };

  const handleRevoke = async (codeId: string) => {
    if (!eventId) return;
    try {
      await eventsApi.revokeJoinCode(eventId, codeId);
      toast.success('Join code revoked');
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke code');
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!eventId) return;
    try {
      await eventsApi.removeMember(eventId, userId);
      toast.success('Member removed');
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Team Members &amp; Join Codes</DialogTitle>
        <DialogDescription>Manage access for {eventName} (ADMIN only).</DialogDescription>
      </DialogHeader>

      <div className="max-h-[65vh] space-y-5 overflow-y-auto text-xs">
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 font-semibold text-[#242424]">
              <KeyRound className="h-4 w-4 text-[#8C6B2D]" /> Join Codes
            </h3>
            <div className="flex items-center gap-2">
              <Select
                aria-label="New join code role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'HOST' | 'STAFF')}
                className="h-8 w-24 text-xs"
              >
                <option value="HOST">HOST</option>
                <option value="STAFF">STAFF</option>
              </Select>
              <Button size="sm" onClick={() => void handleGenerateCode()}>
                <Plus className="h-3.5 w-3.5" /> Generate
              </Button>
            </div>
          </div>

          {freshCode && (
            <div className="flex items-center justify-between rounded-xl border border-[#C5A059]/50 bg-[#FCF9F2] p-3">
              <div>
                <p className="font-semibold text-[#8C6B2D]">One-time code (save now):</p>
                <code className="font-mono text-sm font-bold text-[#242424]">{freshCode}</code>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(freshCode);
                  toast.success('Copied join code');
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
            </div>
          )}

          {loading ? (
            <p className="text-[#737373]">Loading codes...</p>
          ) : (
            <div className="space-y-1.5">
              {codes.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-3 py-2"
                >
                  <div>
                    <span className="font-mono font-medium">{c.maskedIdentifier}</span>{' '}
                    <Badge variant="outline">{c.role}</Badge>{' '}
                    {!c.isActive && <Badge variant="destructive">Revoked</Badge>}
                    <p className="mt-0.5 text-[11px] text-[#737373]">
                      Expires {new Date(c.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  {c.isActive && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#DC5555]"
                      onClick={() => void handleRevoke(c.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-2.5 border-t border-[#E8DFD0] pt-4">
          <h3 className="flex items-center gap-1.5 font-semibold text-[#242424]">
            <Users className="h-4 w-4 text-[#8C6B2D]" /> Members ({members.length})
          </h3>
          <div className="space-y-1.5">
            {members.map((m) => (
              <div
                key={m.user.id}
                className="flex items-center justify-between rounded-xl border border-[#E8DFD0] bg-[#FAF8F3] px-3 py-2"
              >
                <div>
                  <p className="font-semibold text-[#242424]">
                    {m.user.fullName || m.user.email || 'Member'}
                  </p>
                  <p className="text-[11px] text-[#737373]">{m.user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.role === 'ADMIN' ? 'charcoal' : 'outline'}>{m.role}</Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Remove member"
                    onClick={() => void handleRemoveMember(m.user.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#DC5555]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
