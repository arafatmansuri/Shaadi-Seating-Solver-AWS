import * as React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { localAuthAdapter } from '@/store/useAuthStore';

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const [confirmation, setConfirmation] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    const res = await localAuthAdapter.requestPasswordReset(values.email);
    setConfirmation(res.message);
  };

  return (
    <div className="rounded-[16px] border border-[#E8DFD0] bg-white p-7 shadow-card">
      <div className="mb-5 space-y-1.5">
        <Badge variant="muted">Simulated Recovery</Badge>
        <h2 className="font-display text-2xl font-bold text-[#242424]">Reset Password</h2>
        <p className="text-sm text-[#737373]">
          Enter your email to view the simulated password recovery confirmation.
        </p>
      </div>

      {confirmation ? (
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
            Send Simulated Recovery Link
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
