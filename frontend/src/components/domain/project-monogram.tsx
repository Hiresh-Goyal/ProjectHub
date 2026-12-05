import type { ProjectStatus } from '@/api/types';
import { PROJECT_STATUS_META } from '@/lib/domain';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'size-8 rounded-md text-sm',
  md: 'size-10 rounded-lg text-lg',
} as const;

/**
 * The first letter of a project's name, tinted by its status. It gives every project a face you can
 * spot at a glance. Decorative: the name is always written out beside it.
 */
export function ProjectMonogram({ name, status, size = 'md', className }: { name: string; status: ProjectStatus; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span aria-hidden className={cn('tone grid shrink-0 place-items-center font-display font-bold', PROJECT_STATUS_META[status].tone, SIZES[size], className)}>
      {name.trim().charAt(0).toUpperCase() || 'P'}
    </span>
  );
}
