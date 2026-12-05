import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends ComponentProps<'span'> {
  /** A `tone-*` class from globals.css, e.g. "tone-active". */
  tone?: string;
}

export function Badge({ className, tone = 'tone-neutral', ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'tone inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-semibold',
        '[&_svg]:size-3.5 [&_svg]:shrink-0',
        tone,
        className,
      )}
      {...props}
    />
  );
}
