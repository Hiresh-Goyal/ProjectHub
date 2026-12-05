import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { CountUp } from '@/components/motion/count-up';
import { cn } from '@/lib/utils';

interface StatTileProps {
  label: string;
  /** A plain number counts up when it first scrolls into view. Pass a node to show anything else. */
  value: ReactNode;
  hint?: ReactNode;
  /** Draws attention (for example overdue work). Colour is paired with the hint text, never alone. */
  emphasis?: 'none' | 'danger' | 'good';
  to?: string;
  /** `card` has its own border. `cell` sits inside a `StatBand`, which draws the borders and dividers. */
  variant?: 'card' | 'cell';
  className?: string;
}

/** One headline number. Used on the dashboard and in project overviews. */
export function StatTile({ label, value, hint, emphasis = 'none', to, variant = 'card', className }: StatTileProps) {
  const body = (
    <>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          'tabular font-display text-4xl font-bold leading-none tracking-tight',
          emphasis === 'danger' && 'text-destructive',
          emphasis === 'good' && 'text-status-active',
        )}
      >
        {typeof value === 'number' ? <CountUp value={value} /> : value}
      </p>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </>
  );
  const classes = cn(
    'grid content-start gap-2.5 p-4',
    variant === 'card' && 'rounded-xl border bg-card',
    to && (variant === 'card' ? 'transition-colors hover:border-border-strong' : 'transition-colors hover:bg-accent/50'),
    className,
  );
  return to ? (
    <Link to={to} className={cn(classes, 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring')}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

/** Several `StatTile variant="cell"` in one bordered strip, split by hairlines, so a row of numbers reads as one scoreboard. */
export function StatBand({ children, label, columns = 5, className }: { children: ReactNode; label: string; columns?: 4 | 5; className?: string }) {
  return (
    <section
      aria-label={label}
      className={cn(
        'grid grid-cols-2 overflow-hidden rounded-xl border bg-card',
        // Hairlines between neighbours: the gap shows the border colour through the container.
        'gap-px bg-border [&>*]:bg-card',
        columns === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-5',
        // An odd last cell takes the whole row on phones, so no empty slot shows the line colour.
        '[&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1',
        className,
      )}
    >
      {children}
    </section>
  );
}
