import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-xl border border-[#E8DFD0] bg-white px-3.5 py-2 text-sm text-[#242424] placeholder:text-[#737373]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:border-[#C5A059] disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn('text-sm font-medium text-[#242424] leading-none', className)}
    {...props}
  />
));
Label.displayName = 'Label';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[84px] w-full rounded-xl border border-[#E8DFD0] bg-white px-3.5 py-2.5 text-sm text-[#242424] placeholder:text-[#737373]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:border-[#C5A059] disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-xl border border-[#E8DFD0] bg-white px-3 py-2 text-sm text-[#242424] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:border-[#C5A059] disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';
