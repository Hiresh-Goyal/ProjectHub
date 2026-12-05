import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { LogoMark } from '@/components/domain/glyphs';

interface LogoProps {
  to?: string;
  /** Hide the wordmark and show only the mark (collapsed sidebar). */
  markOnly?: boolean;
  className?: string;
  onClick?: () => void;
}

export function Logo({ to = '/', markOnly = false, className, onClick }: LogoProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="ProjectHub home"
      className={cn('inline-flex items-center gap-2.5 rounded-md font-display text-[1.05rem] font-bold tracking-tight text-foreground', className)}
    >
      <LogoMark />
      {!markOnly && <span>ProjectHub</span>}
    </Link>
  );
}
