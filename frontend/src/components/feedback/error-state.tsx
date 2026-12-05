import { LockKeyhole, RefreshCw, SearchX, ServerCrash, WifiOff } from 'lucide-react';
import { isApiError, type ApiErrorKind } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const COPY: Record<ApiErrorKind, { title: string; icon: typeof ServerCrash }> = {
  network: { title: 'Can’t reach the server', icon: WifiOff },
  timeout: { title: 'The server is slow to respond', icon: WifiOff },
  config: { title: 'The app isn’t configured', icon: ServerCrash },
  'bad-request': { title: 'That request wasn’t accepted', icon: ServerCrash },
  unauthorized: { title: 'You’re signed out', icon: LockKeyhole },
  forbidden: { title: 'You don’t have access to this', icon: LockKeyhole },
  'not-found': { title: 'Not found', icon: SearchX },
  conflict: { title: 'Something conflicts with this', icon: ServerCrash },
  server: { title: 'The server hit a problem', icon: ServerCrash },
  unknown: { title: 'Something went wrong', icon: ServerCrash },
};

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  /** Offer the retry even for a refusal, where trying again usually changes nothing (the session restore has no other way forward). */
  alwaysRetry?: boolean;
  /** Replaces the heading that goes with the kind of error. */
  title?: string;
  retrying?: boolean;
  className?: string;
  compact?: boolean;
}

/** Explains what failed and offers a retry. Never shows raw server output. */
export function ErrorState({ error, onRetry, alwaysRetry, title: heading, retrying, className, compact }: ErrorStateProps) {
  const kind: ApiErrorKind = isApiError(error) ? error.kind : 'unknown';
  const { title: kindTitle, icon: Icon } = COPY[kind];
  const title = heading ?? kindTitle;
  const message = isApiError(error) ? error.message : 'An unexpected error occurred.';

  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center text-center', compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-16', className)}
    >
      <Icon className="size-6 text-subtle" aria-hidden />
      <div className="grid max-w-sm gap-1">
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      {onRetry && (alwaysRetry || (kind !== 'forbidden' && kind !== 'not-found')) && (
        <Button variant="outline" size="sm" onClick={onRetry} loading={retrying} className="mt-1">
          {!retrying && <RefreshCw aria-hidden />}
          Try again
        </Button>
      )}
    </div>
  );
}
