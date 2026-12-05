import { useId, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ToggleGroup } from 'radix-ui';
import { cn } from '@/lib/utils';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** Hide the text label (it stays available to screen readers). */
  iconOnly?: boolean;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentOption<T>[];
  'aria-label': string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Single-select button group (view toggles, theme picker). Always has exactly one value. */
export function SegmentedControl<T extends string>({ value, onValueChange, options, size = 'md', className, ...rest }: SegmentedControlProps<T>) {
  const group = useId();
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(next) => {
        if (next) onValueChange(next as T);
      }}
      aria-label={rest['aria-label']}
      className={cn('inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <ToggleGroup.Item
            key={option.value}
            value={option.value}
            aria-label={option.label}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition-colors [&_svg]:size-4',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {active && (
              <motion.span
                layoutId={`segment-${group}`}
                className="absolute inset-0 rounded-md border bg-card"
                transition={{ type: 'spring', duration: 0.3, bounce: 0.1 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon}
              <span className={cn(option.iconOnly && 'sr-only')}>{option.label}</span>
            </span>
          </ToggleGroup.Item>
        );
      })}
    </ToggleGroup.Root>
  );
}
