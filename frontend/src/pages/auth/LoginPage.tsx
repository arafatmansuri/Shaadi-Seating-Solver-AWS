import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/useAuthStore';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const loginAsDemo = useAuthStore((s) => s.loginAsDemo);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'planner@shaadisync.demo', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginValues) => {
    try {
      await login(values.email, values.password);
      toast.success('Signed in to ShaadiSync workspace');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  const handleDemoLogin = () => {
    loginAsDemo();
    toast.success('Entered 400-guest winter wedding demonstration');
    navigate('/dashboard');
  };

  return (
    <div className="rounded-[16px] border border-[#E8DFD0] bg-white p-7 shadow-card">
      <div className="mb-6 space-y-1.5">
        <Badge variant="muted">Simulated Local Auth</Badge>
        <h2 className="font-display text-2xl font-bold text-[#242424]">Welcome Back</h2>
        <p className="text-sm text-[#737373]">
          Sign in to manage events, guests, and seating plans. No credentials are persisted.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            placeholder="planner@shaadisync.demo"
            {...register('email')}
          />
          {errors.email && <p className="text-xs text-[#DC5555]">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#8C6B2D] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter any 6+ character password"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-[#737373] hover:text-[#242424]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-[#DC5555]">{errors.password.message}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm text-[#737373]">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-[#E8DFD0] accent-[#C5A059]"
            {...register('rememberMe')}
          />
          Remember demonstration session
        </label>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Sign In
        </Button>

        <Button type="button" variant="outline" className="w-full" onClick={handleDemoLogin}>
          <Sparkles className="h-4 w-4 text-[#C5A059]" />
          Explore Demo (One-Click Login)
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-[#737373]">
        New to ShaadiSync?{' '}
        <Link to="/signup" className="font-medium text-[#8C6B2D] hover:underline">
          Create planner account
        </Link>
      </p>
    </div>
  );
}
