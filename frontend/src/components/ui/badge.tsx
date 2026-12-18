import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#C5A059]/30 bg-[#F5EEDB] text-[#8C6B2D]',
        charcoal: 'border-[#242424] bg-[#242424] text-[#FAF8F3]',
        outline: 'border-[#E8DFD0] bg-white text-[#242424]',
        success: 'border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D]',
        warning: 'border-[#D97706]/25 bg-[#D97706]/10 text-[#B45309]',
        destructive: 'border-[#DC5555]/25 bg-[#DC5555]/10 text-[#DC5555]',
        info: 'border-[#3B82F6]/25 bg-[#3B82F6]/10 text-[#2563EB]',
        muted: 'border-[#E8DFD0] bg-[#FAF8F3] text-[#737373]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
