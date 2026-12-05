import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { EASE_OUT } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { Segment } from './meters';

/** The segment colours as strokes. Written out in full so Tailwind can see every class name. */
const STROKES: Record<string, string> = {
  'bg-status-planning': 'stroke-status-planning',
  'bg-status-active': 'stroke-status-active',
  'bg-status-completed': 'stroke-status-completed',
  'bg-status-hold': 'stroke-status-hold',
  'bg-primary': 'stroke-primary',
  'bg-priority-high': 'stroke-priority-high',
  'bg-priority-medium': 'stroke-priority-medium',
  'bg-priority-low': 'stroke-priority-low',
};

const RADIUS = 46;
/** The space between neighbouring arcs, as a fraction of the whole ring. */
const GAP = 0.014;

interface DonutProps {
  segments: Segment[];
  label: string;
  /** Shown in the middle of the ring, for example the total. */
  center?: ReactNode;
  className?: string;
}

/**
 * A ring split into one arc per segment. Each arc draws itself in turn. The ring is described to
 * screen readers in words (the same wording as `DistributionBar`), and the numbers are always
 * printed next to it by the caller, so meaning never depends on colour alone.
 */
export function Donut({ segments, label, center, className }: DonutProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const filled = segments.filter((segment) => segment.value > 0);
  const arcs = filled.map((segment, index) => {
    const before = filled.slice(0, index).reduce((sum, s) => sum + s.value, 0);
    const fraction = segment.value / total;
    return { segment, offset: before / total, length: Math.max(fraction - (filled.length > 1 ? GAP : 0), 0.002) };
  });

  return (
    <div className={cn('relative aspect-square', className)}>
      <svg
        viewBox="0 0 120 120"
        role="img"
        aria-label={`${label}: ${segments.map((segment) => `${segment.value} ${segment.label}`).join(', ')}`}
        className="size-full -rotate-90"
      >
        <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12" className="stroke-muted" />
        {total > 0 &&
          arcs.map(({ segment, offset, length }, index) => (
            <motion.circle
              key={segment.key}
              cx="60"
              cy="60"
              r={RADIUS}
              fill="none"
              strokeWidth="12"
              pathLength={1}
              strokeDashoffset={-offset}
              className={STROKES[segment.swatch] ?? 'stroke-primary'}
              initial={{ strokeDasharray: '0 1' }}
              animate={{ strokeDasharray: `${length} ${1 - length}` }}
              transition={{ duration: 0.8, delay: 0.1 + index * 0.12, ease: EASE_OUT }}
            />
          ))}
      </svg>
      {center ? <div className="absolute inset-0 grid place-content-center justify-items-center text-center">{center}</div> : null}
    </div>
  );
}
