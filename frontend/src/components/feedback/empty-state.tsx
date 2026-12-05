import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Tighter padding for use inside panels and columns. */
  compact?: boolean;
}

/** An empty screen is an invitation to act: say what belongs here and offer the next step. */
export function EmptyState({ icon, title, description, action, className, compact }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-16',
        className,
      )}
    >
      {icon && <div className="text-subtle [&_svg]:size-6">{icon}</div>}
      <div className="grid max-w-sm gap-1">
        <h3 className={cn('font-display font-semibold', compact ? 'text-sm' : 'text-base')}>{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
