import { cn } from '@/lib/utils';

interface LogoProps {
  variant?: 'dark' | 'light';
  collapsed?: boolean;
  className?: string;
}

export function BrandLogo({ variant = 'dark', collapsed = false, className }: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="16"
          fill={variant === 'light' ? '#333333' : '#242424'}
          stroke="#C5A059"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle cx="26" cy="32" r="13" stroke="#C5A059" strokeWidth="3.2" />
        <circle cx="38" cy="32" r="13" stroke="#FAF8F3" strokeWidth="3.2" />
        <circle cx="32" cy="32" r="3" fill="#C5A059" />
      </svg>
      {!collapsed && (
        <span className="font-display text-xl font-semibold tracking-tight">
          <span className={variant === 'light' ? 'text-[#FAF8F3]' : 'text-[#242424]'}>
            Shaadi
          </span>
          <span className="text-[#C5A059]">Sync.</span>
        </span>
      )}
    </div>
  );
}
