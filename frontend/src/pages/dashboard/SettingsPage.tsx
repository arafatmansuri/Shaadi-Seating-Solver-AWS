import * as React from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/StatusFeedback';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { EMPTY_LIST, EMPTY_ASSIGNMENTS, useWeddingStore } from '@/store/useWeddingStore';
import { APP_CONFIG } from '@/config/env';

export function SettingsPage() {
  const settings = useWeddingStore((s) => s.settings);
  const activeEventId = useWeddingStore((s) => s.activeEventId);
  const guests = useWeddingStore((s) => s.guestsByEvent[activeEventId] ?? EMPTY_LIST);
  const venue = useWeddingStore((s) => s.venuesByEvent[activeEventId]);
  const assignments = useWeddingStore((s) => s.assignmentsByEvent[activeEventId] ?? EMPTY_ASSIGNMENTS);
  const updateSettings = useWeddingStore((s) => s.updateSettings);
  const resetDemoData = useWeddingStore((s) => s.resetDemoData);

  const [resetConfirm, setResetConfirm] = React.useState(false);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: APP_CONFIG.appMode,
      activeEventId,
      guests,
      venue,
      assignments,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shaadisync-workspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported JSON workspace backup');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#242424]">Application Settings</h1>
        <p className="text-sm text-[#737373]">
          Configure organization defaults, seating solver preferences, and local demonstration
          storage.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Organization &amp; Event Defaults</CardTitle>
          <CardDescription>Applied to newly created events and PDF headers</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="org-name">Organization Name</Label>
            <Input
              id="org-name"
              value={settings.organizationName}
              onChange={(e) => updateSettings({ organizationName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="def-cap">Default Table Capacity</Label>
            <Input
              id="def-cap"
              type="number"
              min={4}
              max={16}
              value={settings.defaultTableCapacity}
              onChange={(e) =>
                updateSettings({ defaultTableCapacity: Math.max(4, Number(e.target.value)) })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Workspace &amp; Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Auto-Validate Hard Constraints on Manual Moves</p>
              <p className="text-xs text-[#737373]">
                Prevent dragging or assigning guests into violating seats
              </p>
            </div>
            <Switch
              checked={settings.autoValidateOnMove}
              onCheckedChange={(checked) => updateSettings({ autoValidateOnMove: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Show Interactive Table Tooltips</p>
              <p className="text-xs text-[#737373]">Display zone &amp; occupancy on hover</p>
            </div>
            <Switch
              checked={settings.showTableTooltips}
              onCheckedChange={(checked) => updateSettings({ showTableTooltips: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">RSVP Confirmation Alerts</p>
              <p className="text-xs text-[#737373]">Log activity notifications for RSVP updates</p>
            </div>
            <Switch
              checked={settings.notifyOnRsvp}
              onCheckedChange={(checked) => updateSettings({ notifyOnRsvp: checked })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Export &amp; Demonstration Reset</CardTitle>
          <CardDescription>
            LocalStorage schema v{APP_CONFIG.storageVersion} • Mode: {APP_CONFIG.appMode}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExportJson}>
            <Download className="h-4 w-4" />
            Export Workspace JSON
          </Button>
          <Button variant="destructive" onClick={() => setResetConfirm(true)}>
            <RotateCcw className="h-4 w-4" />
            Reset Demonstration Data
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={resetConfirm}
        onOpenChange={setResetConfirm}
        title="Reset All Demonstration Data?"
        description="This clears your local edits and restores the default 400-guest winter wedding event."
        confirmLabel="Reset Everything"
        destructive
        onConfirm={() => {
          resetDemoData();
          toast.success('Restored fresh demonstration data');
        }}
      />
    </div>
  );
}
