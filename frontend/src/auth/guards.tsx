import { Navigate, Outlet, useLocation } from 'react-router';
import { LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from './auth-provider';
import { AccessDenied } from '@/pages/system/error-pages';
import { BootScreen } from '@/components/feedback/boot-screen';

interface FromState {
  from?: { pathname: string; search?: string; hash?: string };
}

export function RequireAuth() {
  const { user, boot, lastSignOut } = useAuth();
  const location = useLocation();
  // After a reload the stored credentials are still being checked: wait, don't redirect.
  if (boot !== 'ready') return <BootScreen />;
  if (!user) {
    // A deliberate sign-out goes home; an expired or missing session goes to sign-in and remembers where we were.
    if (lastSignOut === 'manual') return <Navigate to="/" replace />;
    return <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search } } satisfies FromState} />;
  }
  return <Outlet />;
}

/** Sign-in and registration are for signed-out visitors. Signed-in users are sent on. */
export function PublicOnly() {
  const { user, boot } = useAuth();
  const location = useLocation();
  if (boot !== 'ready') return <BootScreen />;
  if (user) {
    const from = (location.state as FromState | null)?.from;
    const target = from?.pathname && from.pathname.startsWith('/') && from.pathname !== '/login' ? `${from.pathname}${from.search ?? ''}` : '/app';
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}

/** The app proper needs a company, unless the person is a global admin. Everyone else onboards first. */
export function RequireWorkspace() {
  const { user, isGlobalAdmin } = useAuth();
  if (user && user.companyId === null && !isGlobalAdmin) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { adminStatus, isGlobalAdmin, retryAdminProbe } = useAuth();
  if (isGlobalAdmin) return <Outlet />;
  if (adminStatus === 'unknown') {
    return (
      <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-20 text-center">
        <LockKeyhole className="size-6 text-subtle" aria-hidden />
        <div className="grid max-w-sm gap-1">
          <h2 className="font-display text-base font-semibold">Administrator access couldn’t be checked</h2>
          <p className="text-sm text-muted-foreground">
            The server didn’t confirm whether you’re a global administrator. That is not the same as being denied access.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void retryAdminProbe()}>
          Check again
        </Button>
      </div>
    );
  }
  return <AccessDenied />;
}
