import { Loader } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/feedback/error-state';
import { isApiError } from '@/api/errors';
import { useAuth } from '@/auth/auth-provider';
import { useSlowHint } from '@/hooks/use-slow-hint';

/**
 * Shown for the moment after a reload while the session is restored (the refresh cookie is traded for a new access token and
 * the profile loaded), so protected pages never flash and a signed-in person is never bounced to the sign-in form. If the
 * server can't be reached the session is kept: retry, or sign out to discard it.
 */
export function BootScreen() {
  const { boot, bootError, retryRestore, signOut } = useAuth();
  const slow = useSlowHint(boot === 'restoring');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Logo to="/" />
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 flex-col items-center justify-center px-6 pb-24">
        {boot === 'unreachable' ? (
          <div className="flex flex-col items-center gap-2">
            {/* A 403 here can only be the server refusing this web address, so say that instead of "no access". */}
            <ErrorState
              error={bootError}
              onRetry={retryRestore}
              alwaysRetry
              title={isApiError(bootError) && bootError.kind === 'forbidden' ? 'The server won’t accept this address' : undefined}
              className="py-6"
            />
            <Button variant="ghost" size="sm" onClick={signOut}>
              Sign out instead
            </Button>
          </div>
        ) : (
          <div role="status" className="flex flex-col items-center gap-3 text-center">
            <Loader className="size-5 animate-spin text-subtle" aria-hidden />
            <p className="text-sm text-muted-foreground">Restoring your session…</p>
            {slow && <p className="max-w-xs text-xs text-subtle">The server is taking longer than usual. It may be waking up, so this can take a moment.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
