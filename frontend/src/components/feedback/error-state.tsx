import { useInRouterContext, useLocation, useNavigate } from 'react-router';
import { LockKeyhole, LogIn, RefreshCw, SearchX, ServerCrash, WifiOff } from 'lucide-react';
import { isApiError, type ApiErrorKind } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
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

/**
 * What to do when the session is gone: sign in again. Trying the same request again can't help, because nothing is signed in to send it.
 * It forgets the stale session first, so the sign-in page isn't bounced back to a screen that is already broken, and it brings the
 * person back to this page afterwards.
 */
function SignInAction() {
  const { expireSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Button
      size="sm"
      className="mt-1"
      onClick={() => {
        expireSession();
        navigate('/login', { state: { from: { pathname: location.pathname, search: location.search } } });
      }}
    >
      <LogIn aria-hidden />
      Sign in
    </Button>
  );
}

/** Explains what failed and offers a retry. Never shows raw server output. A signed-out message offers to sign in instead. */
export function ErrorState({ error, onRetry, alwaysRetry, title: heading, retrying, className, compact }: ErrorStateProps) {
  const kind: ApiErrorKind = isApiError(error) ? error.kind : 'unknown';
  const { title: kindTitle, icon: Icon } = COPY[kind];
  const title = heading ?? kindTitle;
  const message = isApiError(error) ? error.message : 'An unexpected error occurred.';
  // The sign-in page is a route, so the button only makes sense inside the router.
  const inRouter = useInRouterContext();
  const offerSignIn = kind === 'unauthorized' && inRouter;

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
      {offerSignIn ? (
        <SignInAction />
      ) : (
        onRetry &&
        (alwaysRetry || (kind !== 'forbidden' && kind !== 'not-found')) && (
          <Button variant="outline" size="sm" onClick={onRetry} loading={retrying} className="mt-1">
            {!retrying && <RefreshCw aria-hidden />}
            Try again
          </Button>
        )
      )}
    </div>
  );
}
