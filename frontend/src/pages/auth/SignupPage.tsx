import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/useAuthStore';

const signupSchema = z
  .object({
    fullName: z.string().min(2, 'Full name is required'),
    organization: z.string().min(2, 'Organization name is required'),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().optional(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v, 'You must accept the demonstration terms'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const navigate = useNavigate();
  const signup = useAuthStore((s) => s.signup);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { acceptTerms: true },
  });

  const onSubmit = async (values: SignupValues) => {
    await signup(values);
    toast.success('Simulated planner account ready');
    navigate('/dashboard');
  };

  return (
    <div className="rounded-[16px] border border-[#E8DFD0] bg-white p-7 shadow-card">
      <div className="mb-5 space-y-1.5">
        <Badge variant="muted">Simulated Registration</Badge>
        <h2 className="font-display text-2xl font-bold text-[#242424]">Create Planner Account</h2>
        <p className="text-sm text-[#737373]">
          Set up your local demonstration workspace. Passwords are never saved to storage.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" placeholder="Ananya Deshpande" {...register('fullName')} />
            {errors.fullName && <p className="text-xs text-[#DC5555]">{errors.fullName.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="organization">Company / Venue</Label>
            <Input id="organization" placeholder="Royal Events Co." {...register('organization')} />
            {errors.organization && (
              <p className="text-xs text-[#DC5555]">{errors.organization.message}</p>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="signup-email">Email</Label>
            <Input id="signup-email" type="email" placeholder="ananya@events.in" {...register('email')} />
            {errors.email && <p className="text-xs text-[#DC5555]">{errors.email.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="signup-phone">Phone Number</Label>
            <Input id="signup-phone" placeholder="+91 98200 11223" {...register('phone')} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="signup-pass">Password</Label>
            <Input id="signup-pass" type="password" {...register('password')} />
            {errors.password && <p className="text-xs text-[#DC5555]">{errors.password.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="signup-confirm">Confirm Password</Label>
            <Input id="signup-confirm" type="password" {...register('confirmPassword')} />
            {errors.confirmPassword && (
              <p className="text-xs text-[#DC5555]">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        <label className="flex items-start gap-2 text-xs text-[#737373]">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-[#E8DFD0] accent-[#C5A059]"
            {...register('acceptTerms')}
          />
          <span>I understand this is a local frontend demonstration with synthetic guest data.</span>
        </label>
        {errors.acceptTerms && <p className="text-xs text-[#DC5555]">{errors.acceptTerms.message}</p>}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Create Workspace
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-[#737373]">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#8C6B2D] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
