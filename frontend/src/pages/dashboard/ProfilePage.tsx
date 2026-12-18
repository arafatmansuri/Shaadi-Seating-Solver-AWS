import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { getInitials } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const [fullName, setFullName] = React.useState(user?.fullName ?? '');
  const [organization, setOrganization] = React.useState(user?.organization ?? '');
  const [email, setEmail] = React.useState(user?.email ?? '');
  const [role, setRole] = React.useState(user?.role ?? 'Lead Wedding Planner');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ fullName, organization, email, role });
    toast.success('Updated planner profile');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#242424]">Planner Profile</h1>
        <p className="text-sm text-[#737373]">
          Manage your local demonstration profile details.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#242424] font-display text-xl font-bold text-[#C5A059]">
            {getInitials(fullName || 'EP')}
          </div>
          <div>
            <CardTitle>{fullName}</CardTitle>
            <CardDescription>{organization}</CardDescription>
            <Badge variant="muted" className="mt-1">
              Simulated Demo Profile
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">Full Name</Label>
                <Input
                  id="prof-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-org">Organization</Label>
                <Input
                  id="prof-org"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Email</Label>
                <Input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-role">Role</Label>
                <Input id="prof-role" value={role} onChange={(e) => setRole(e.target.value)} />
              </div>
            </div>
            <Button type="submit">Save Profile</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
