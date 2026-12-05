import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface ProgressBarProps {
  /** 0–1. */
  value: number;
  label: string;
  className?: string;
  tone?: 'primary' | 'active';
}

/** Single-value progress. The fill grows with a transform, so it never triggers layout. */
export function ProgressBar({ value, label, className, tone = 'primary' }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <motion.div
        className={cn('h-full origin-left rounded-full', tone === 'active' ? 'bg-status-active' : 'bg-primary')}
        style={{ width: '100%' }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** Tailwind background class for the bar segment and legend swatch. */
  swatch: string;
}

interface DistributionBarProps {
  segments: Segment[];
  label: string;
  className?: string;
}

/**
 * Stacked bar with a legend that carries the counts, so meaning never depends on colour alone.
 */
export function DistributionBar({ segments, label, className }: DistributionBarProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className={cn('grid gap-3', className)}>
      <div
        role="img"
        aria-label={`${label}: ${segments.map((s) => `${s.value} ${s.label}`).join(', ')}`}
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s, i) => (
              <motion.div
                key={s.key}
                className={cn('h-full origin-left', s.swatch)}
                style={{ flexGrow: s.value, flexBasis: 0 }}
                initial={{ scaleX: 0, opacity: 0.4 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.5, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
              />
            ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2 text-muted-foreground">
            <span aria-hidden className={cn('size-2.5 rounded-[3px]', s.swatch)} />
            {s.label}
            <span className="tabular font-semibold text-foreground">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
