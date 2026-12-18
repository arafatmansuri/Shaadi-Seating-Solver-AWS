import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';

export function AuthLayout() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#FAF8F3]">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#1E1A16] p-10 text-[#FAF8F3]">
        <img
          src="/images/auth-mandap.svg"
          alt="Luxury Indian winter wedding pavilion illustration"
          className="absolute inset-0 h-full w-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#181512]/90 via-[#1E1A16]/45 to-[#1E1A16]/60" />

        <div className="relative z-10">
          <Link to="/" aria-label="Return to ShaadiSync home">
            <BrandLogo variant="light" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C5A059]">
            Where Tradition Meets Intelligence
          </p>
          <h1 className="font-display text-4xl font-semibold leading-tight text-[#FAF8F3]">
            Thoughtful seating for every elder, family, and VIP.
          </h1>
          <p className="text-sm leading-relaxed text-[#FAF8F3]/80">
            Organize 400+ winter wedding guests across heated bays, accessible aisles, and
            conflict-free family tables in seconds.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-[#FAF8F3]/70">
          <span>Simulated Local Authentication</span>
          <span>Cognito-Ready Adapter</span>
        </div>
      </div>

      <div className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/">
              <BrandLogo />
            </Link>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
