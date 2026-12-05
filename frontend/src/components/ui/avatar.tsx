import { avatarTone, cn, initials } from '@/lib/utils';

const sizes = {
  xs: 'size-5 text-[10px]',
  sm: 'size-6 text-[11px]',
  md: 'size-8 text-xs',
  lg: 'size-10 text-sm',
  xl: 'size-14 text-lg',
} as const;

interface AvatarProps {
  name: string | null | undefined;
  /** Seed for the tint, usually the user ID, so a person keeps the same colour everywhere. */
  seed?: string | number;
  size?: keyof typeof sizes;
  className?: string;
}

export function Avatar({ name, seed, size = 'md', className }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name ?? 'Unknown user'}
      title={name ?? undefined}
      className={cn(
        'tone inline-flex shrink-0 items-center justify-center rounded-full font-semibold leading-none',
        avatarTone(seed ?? name ?? '?'),
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

interface AvatarStackProps {
  people: { key: string | number; name: string }[];
  max?: number;
  size?: keyof typeof sizes;
}

/** Overlapping avatars with a "+N" overflow chip. */
export function AvatarStack({ people, max = 3, size = 'sm' }: AvatarStackProps) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className="inline-flex items-center -space-x-1.5">
      {shown.map((p) => (
        <Avatar key={p.key} name={p.name} seed={p.key} size={size} className="ring-2 ring-card" />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground ring-2 ring-card',
            sizes[size],
          )}
          title={`${extra} more`}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
