import type { ProjectStatus, TaskPriority, TaskStatus } from '@/api/types';
import { cn } from '@/lib/utils';

/**
 * The status glyph system. Each state is a ring, a half disc or a check, so a board can be read
 * without relying on colour. The same shapes drive the logo mark.
 */
interface GlyphProps {
  className?: string;
  /** When set, the glyph is exposed to assistive tech with this name; otherwise it is decorative. */
  label?: string;
}

const svgProps = (label?: string) =>
  label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);

const Ring = ({ dashed }: { dashed?: boolean }) => (
  <circle
    cx="8"
    cy="8"
    r="6.25"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeDasharray={dashed ? '2.4 2.1' : undefined}
    strokeLinecap="round"
  />
);

const Check = () => (
  <>
    <circle cx="8" cy="8" r="7" fill="currentColor" />
    <path d="M5.2 8.2 7.2 10.2 10.9 6.1" fill="none" stroke="var(--card)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export function TaskStatusGlyph({ status, className, label }: GlyphProps & { status: TaskStatus }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4 shrink-0', className)} {...svgProps(label)}>
      {status === 'TODO' && <Ring />}
      {status === 'IN_PROGRESS' && (
        <>
          <Ring />
          <path d="M8 3.75a4.25 4.25 0 0 1 0 8.5Z" fill="currentColor" />
        </>
      )}
      {status === 'COMPLETED' && <Check />}
    </svg>
  );
}

export function ProjectStatusGlyph({ status, className, label }: GlyphProps & { status: ProjectStatus }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4 shrink-0', className)} {...svgProps(label)}>
      {status === 'PLANNING' && <Ring dashed />}
      {status === 'ACTIVE' && (
        <>
          <Ring />
          <circle cx="8" cy="8" r="2.6" fill="currentColor" />
        </>
      )}
      {status === 'COMPLETED' && <Check />}
      {status === 'ON_HOLD' && (
        <>
          <Ring />
          <rect x="5.7" y="5.5" width="1.5" height="5" rx="0.6" fill="currentColor" />
          <rect x="8.8" y="5.5" width="1.5" height="5" rx="0.6" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

const PRIORITY_BARS: Record<TaskPriority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };

/** Three ascending bars; the number filled shows the level. */
export function PriorityGlyph({ priority, className, label }: GlyphProps & { priority: TaskPriority }) {
  const filled = PRIORITY_BARS[priority];
  return (
    <svg viewBox="0 0 16 16" className={cn('size-4 shrink-0', className)} {...svgProps(label)}>
      {[0, 1, 2].map((i) => {
        const height = 4 + i * 3;
        return (
          <rect
            key={i}
            x={2.5 + i * 4}
            y={13 - height}
            width="2.6"
            height={height}
            rx="0.8"
            fill="currentColor"
            opacity={i < filled ? 1 : 0.28}
          />
        );
      })}
    </svg>
  );
}

/** The logo mark: the in-progress glyph on an accent tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <circle cx="16" cy="16" r="7.25" fill="none" strokeWidth="2.5" className="stroke-primary-foreground" />
      <path d="M16 8.75A7.25 7.25 0 0 1 23.25 16H16Z" className="fill-primary-foreground" />
      <circle cx="24.5" cy="7.5" r="3.25" className="fill-assist stroke-primary" strokeWidth="1.5" />
    </svg>
  );
}
