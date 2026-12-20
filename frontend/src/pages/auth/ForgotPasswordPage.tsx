import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { isBackendMode } from '@/config/env';
import { isCognitoConfigured } from '@/services/auth/cognitoClient';
import { useAuthStore } from '@/store/useAuthStore';

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const forgotPassword = useAuthStore((s) => s.forgotPassword);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const cognitoActive = isBackendMode() && isCognitoConfigured();

  const [confirmation, setConfirmation] = React.useState<string | null>(null);
  const [resetEmail, setResetEmail] = React.useState<string | null>(null);
  const [code, setCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [resetting, setResetting] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    const cleanEmail = values.email.trim().toLowerCase();
    try {
      await forgotPassword(cleanEmail);
      if (cognitoActive) {
        setResetEmail(cleanEmail);
        toast.success('Reset code sent to your email.');
        return;
      }
      setConfirmation(
        `Simulated recovery link prepared for ${cleanEmail}. No external email was sent in local/demo mode.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send reset code');
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail || code.trim().length < 4) {
      toast.error('Enter the verification code sent to your email.');
      return;
    }
    if (newPassword.length < 10) {
      toast.error('New password must be at least 10 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(resetEmail, code.trim(), newPassword);
      toast.success('Password reset complete! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="rounded-[16px] border border-[#E8DFD0] bg-white p-7 shadow-card">
      <div className="mb-5 space-y-1.5">
        <Badge variant="muted">{cognitoActive ? 'Cognito Recovery' : 'Simulated Recovery'}</Badge>
        <h2 className="font-display text-2xl font-bold text-[#242424]">Reset Password</h2>
        <p className="text-sm text-[#737373]">
          {cognitoActive
            ? 'Enter your email to receive a password reset verification code.'
            : 'Enter your email to view the simulated password recovery confirmation.'}
        </p>
      </div>

      {resetEmail ? (
        <form onSubmit={handleConfirmReset} className="space-y-3.5">
          <p className="text-xs text-[#737373]">
            Code sent to <strong>{resetEmail}</strong>.
          </p>
          <div className="space-y-1">
            <Label htmlFor="reset-code">Verification Code</Label>
            <Input
              id="reset-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. 123456"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="reset-new-pass">New Password</Label>
            <Input
              id="reset-new-pass"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="reset-confirm-pass">Confirm New Password</Label>
            <Input
              id="reset-confirm-pass"
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={resetting}>
            {resetting ? 'Updating...' : 'Set New Password'}
          </Button>
        </form>
      ) : confirmation ? (
        <div className="space-y-4 rounded-xl border border-[#16835D]/30 bg-[#16835D]/5 p-4 text-sm">
          <div className="flex items-start gap-2.5 text-[#16835D]">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{confirmation}</p>
          </div>
          <Link to="/login" className="block">
            <Button variant="outline" className="w-full">
              Return to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="recovery-email">Email</Label>
            <Input
              id="recovery-email"
              type="email"
              placeholder="planner@shaadisync.demo"
              {...register('email')}
            />
            {errors.email && <p className="text-xs text-[#DC5555]">{errors.email.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting
              ? 'Sending...'
              : cognitoActive
                ? 'Send Reset Code'
                : 'Send Simulated Recovery Link'}
          </Button>
        </form>
      )}

      <p className="mt-5 text-center text-sm text-[#737373]">
        <Link to="/login" className="font-medium text-[#8C6B2D] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}
