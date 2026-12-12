import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { adminApi, authApi, usersApi } from '@/api/endpoints';
import { onSignOutElsewhere, refreshSession, session, setUnauthorizedHandler } from '@/api/client';
import { ApiError, isApiError } from '@/api/errors';
import type { AdminStatus, CreateUserRequest, UserResponse } from '@/api/types';
import { toViewer, type Viewer } from '@/lib/permissions';

type SignOutReason = 'manual' | 'expired';

/**
 * Where a page load is in recovering the previous session.
 * `restoring`: this browser signed in before, so the refresh cookie is being traded for a new access token and the profile loaded.
 * `unreachable`: that failed for a reason other than "the session is over", so it is kept and the person can retry.
 * `ready`: nothing left to resolve; `user` is the answer.
 */
export type BootState = 'restoring' | 'unreachable' | 'ready';

interface AuthContextValue {
  user: UserResponse | null;
  boot: BootState;
  bootError: ApiError | null;
  /** Tries to restore the session again after an `unreachable` boot. */
  retryRestore: () => void;
  /** Result of the GET /admin probe. `unknown` means the probe failed for a reason other than 403. */
  adminStatus: AdminStatus;
  isGlobalAdmin: boolean;
  viewer: Viewer | null;
  /** Why the last session ended, so the login page and route guards can react. */
  lastSignOut: SignOutReason | null;
  signIn: (email: string, password: string) => Promise<UserResponse>;
  signUp: (input: CreateUserRequest) => Promise<UserResponse>;
  signOut: () => void;
  /**
   * Signs in again with the current email and a password, replacing the access token and the refresh cookie. The server
   * revokes every refresh token when a password changes, this device's included, so this is how the device stays signed in.
   */
  renewSignIn: (password: string) => Promise<void>;
  refreshUser: () => Promise<UserResponse>;
  retryAdminProbe: () => Promise<void>;
  acknowledgeSignOut: () => void;
  /**
   * Forgets a session that can't be used any more, so the sign-in page takes over and brings the person back afterwards.
   * It is what "Sign in" does on a "you're signed out" message.
   */
  expireSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * 200 = global admin, 403 = not an admin. Anything else is "unknown", never "not an admin".
 * A refusal never ends the session here: the client sorts a 401 that is really a 403 out before it gets this far.
 */
async function probeAdmin(): Promise<AdminStatus> {
  try {
    return await adminApi.probe();
  } catch {
    return 'unknown';
  }
}

/**
 * Authentication state lives in React state plus the API client, which holds the access token in memory. On load, a browser that
 * signed in before trades its refresh cookie for a new token and loads the profile before anything protected renders, so a reload
 * keeps you signed in and a session that ran out lands on sign-in. Signing out, or the server ending the session, forgets the token.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserResponse | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>('unknown');
  const [lastSignOut, setLastSignOut] = useState<SignOutReason | null>(null);
  const [boot, setBoot] = useState<BootState>(() => (session.canRestore() ? 'restoring' : 'ready'));
  const [bootError, setBootError] = useState<ApiError | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  const endSession = useCallback(
    (reason: SignOutReason) => {
      session.end();
      queryClient.clear();
      setUser(null);
      setAdminStatus('unknown');
      setBootError(null);
      setBoot('ready');
      setLastSignOut(reason);
    },
    [queryClient],
  );

  // The server ended the session: the refresh cookie was refused, or a fresh token was rejected too.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (session.isActive()) endSession('expired');
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  // Signing out in another tab signs out here too, instead of leaving this tab running on a token for up to 15 more minutes.
  useEffect(() => onSignOutElsewhere(() => endSession('manual')), [endSession]);

  // Recover the session after a reload. The refresh is shared, so React's dev-mode double effect still sends it once; the attempt
  // counter keeps a re-run from starting a second restore.
  const startedAttempt = useRef<number | null>(null);
  useEffect(() => {
    if (startedAttempt.current === restoreAttempt) return;
    startedAttempt.current = restoreAttempt;
    void (async () => {
      if (!session.canRestore()) {
        // This browser hasn't signed in (or signed out), so there is nothing to wait for.
        setBoot('ready');
        return;
      }
      try {
        await refreshSession();
        const me = await usersApi.me();
        const status = await probeAdmin();
        // The session may have ended while those two were being asked. If so, this is not a signed-in page load.
        session.assertActive();
        setUser(me);
        setAdminStatus(status);
        setBootError(null);
        setBoot('ready');
      } catch (error) {
        // Refused: the cookie ran out or was revoked, so the person signs in again.
        if (isApiError(error) && error.kind === 'unauthorized') {
          endSession('expired');
          return;
        }
        // Anything else (network, 5xx, timeout, a misconfigured server) says nothing about the session: keep it and let the person retry.
        setBootError(isApiError(error) ? error : new ApiError({ message: 'Something went wrong while restoring your session.', status: 0, kind: 'unknown' }));
        setBoot('unreachable');
      }
    })();
  }, [restoreAttempt, endSession]);

  const retryRestore = useCallback(() => {
    setBoot('restoring');
    setBootError(null);
    setRestoreAttempt((n) => n + 1);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      // A 401 here means a wrong email or password. Success also sets the refresh cookie.
      const { accessToken } = await authApi.login({ email: email.trim().toLowerCase(), password });
      session.begin(accessToken);
      queryClient.clear();
      try {
        const me = await usersApi.me();
        const status = await probeAdmin();
        // The session may have ended while those two were being asked. Carrying on would show the app with no way to load anything.
        session.assertActive();
        setUser(me);
        setAdminStatus(status);
        setBootError(null);
        setBoot('ready');
        setLastSignOut(null);
        return me;
      } catch (error) {
        // Signed in but the profile couldn't be loaded: don't leave a half-open session behind.
        session.end();
        throw error;
      }
    },
    [queryClient],
  );

  const signUp = useCallback(
    async (input: CreateUserRequest) => {
      const email = input.email.trim().toLowerCase();
      await usersApi.register({ name: input.name.trim(), email, password: input.password });
      try {
        return await signIn(email, input.password);
      } catch (error) {
        throw new ApiError({
          message: 'Your account was created, but signing in failed. Try signing in with your new details.',
          status: isApiError(error) ? error.status : 0,
          kind: isApiError(error) ? error.kind : 'unknown',
        });
      }
    },
    [signIn],
  );

  // The server revokes the refresh token and clears its cookie. That doesn't change what the person sees next, so it runs in
  // the background, and a failure (offline, say) is not worth interrupting a sign-out for: this device has already forgotten it.
  const signOut = useCallback(() => {
    endSession('manual');
    void authApi.logout().catch(() => undefined);
  }, [endSession]);

  const renewSignIn = useCallback(
    async (password: string) => {
      if (!user) throw new ApiError({ message: 'You are signed out. Sign in to continue.', status: 401, kind: 'unauthorized' });
      const { accessToken } = await authApi.login({ email: user.email.trim().toLowerCase(), password });
      session.begin(accessToken);
    },
    [user],
  );

  const refreshUser = useCallback(async () => {
    const me = await usersApi.me();
    // A sign-out (here or in another tab) may have happened while the profile was on its way. Don't bring the person back with it.
    session.assertActive();
    setUser(me);
    return me;
  }, []);

  const retryAdminProbe = useCallback(async () => {
    const status = await probeAdmin();
    // Nobody to attach the answer to if the session ended meanwhile.
    if (session.isActive()) setAdminStatus(status);
  }, []);

  const expireSession = useCallback(() => endSession('expired'), [endSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      boot,
      bootError,
      retryRestore,
      adminStatus,
      isGlobalAdmin: adminStatus === 'admin',
      viewer: user ? toViewer(user, adminStatus === 'admin') : null,
      lastSignOut,
      signIn,
      signUp,
      signOut,
      renewSignIn,
      refreshUser,
      retryAdminProbe,
      acknowledgeSignOut: () => setLastSignOut(null),
      expireSession,
    }),
    [user, boot, bootError, retryRestore, adminStatus, lastSignOut, signIn, signUp, signOut, renewSignIn, refreshUser, retryAdminProbe, expireSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** For components that only render when signed in (everything below RequireAuth). */
// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  const auth = useAuth();
  if (!auth.user || !auth.viewer) throw new Error('useSession requires a signed-in user');
  return { ...auth, user: auth.user, viewer: auth.viewer };
}
