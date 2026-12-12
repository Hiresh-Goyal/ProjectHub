import { API_BASE_URL, API_CONFIG_ERROR } from '@/lib/env';
import { ApiError, isApiError, kindForStatus, messageFromBody } from './errors';
import type { LoginResponse } from './types';

/**
 * Centralized HTTP client and session.
 *
 * The backend signs people in with a token flow:
 *
 *   POST /auth/login    { email, password }  ->  { accessToken, tokenType, expiresIn } and a refresh cookie
 *   POST /auth/refresh  (the cookie)         ->  a new access token and a new refresh cookie
 *
 * The access token is short-lived (15 minutes on the real server). It lives only in this module's memory, so it is gone after a
 * reload, and every request sends it as `Authorization: Bearer …`. The refresh token is an HttpOnly cookie that scripts cannot
 * read, and the browser only sends it to /auth/*. It is what keeps a person signed in across a reload or a new tab: the app trades
 * it for a fresh access token on load, and again whenever a request is rejected because the access token ran out.
 *
 * Three things about the server shape the code below.
 *
 * 1. Refresh tokens rotate, and presenting one that was already used is treated as theft: the whole chain is revoked and the
 *    person is signed out everywhere. So two refreshes must never overlap. Every caller in this tab shares one in-flight request
 *    (React's dev double-effect and a burst of parallel 401s would otherwise send two), and a Web Lock queues the request behind a
 *    refresh running in another tab.
 * 2. Signing out calls POST /auth/logout, which revokes the refresh token chain and clears the cookie (the call is sent with
 *    `keepalive`, so it still completes if the tab is closed straight after). A small "signed in" hint kept
 *    in localStorage makes the sign-out stick even when that call can't be made (offline, say): without the hint the app doesn't
 *    try to restore a session, so a reload stays signed out and nobody asks the server for a refresh that is bound to fail. It also
 *    saves visitors who never signed in a 401 on every page load, and it is how one tab tells the others about a sign-out.
 * 3. A 401 does not always mean the session is over. A Spring Boot server sends "not allowed" through its /error path, and when that
 *    path needs a sign-in too, the answer comes back as 401 instead of 403 (GET /admin did exactly this for everyone who is not a
 *    global administrator). So when a brand-new token is refused, the client first asks the server who the token belongs to. If the
 *    server knows, only that one request was refused and it fails as the 403 it really is. Only when the server doesn't know the
 *    token either is the session over.
 */

/** "This browser has a session worth restoring." It holds no secret, which is why plain localStorage will do. */
const HINT_KEY = 'projecthub.signed-in.v1';
const REFRESH_LOCK = 'projecthub-refresh';
const DEFAULT_TIMEOUT_MS = 60_000;

let accessToken: string | null = null;
/** In-memory twin of the hint, for browsers where localStorage is unavailable (private windows, blocked site data). */
let signedIn = false;
let unauthorizedHandler: (() => void) | null = null;

/** `null` means storage can't be used at all, which is different from "nothing stored". */
function readHint(): boolean | null {
  try {
    return window.localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return null;
  }
}

function writeHint(on: boolean) {
  try {
    if (on) window.localStorage.setItem(HINT_KEY, '1');
    else window.localStorage.removeItem(HINT_KEY);
  } catch {
    // The hint is a convenience. Without it the session works until the page reloads.
  }
}

const signedOutError = () => new ApiError({ message: 'You are signed out. Sign in to continue.', status: 401, kind: 'unauthorized' });
const endedError = () => new ApiError({ message: 'Your session has ended. Sign in again to continue.', status: 401, kind: 'unauthorized' });
/** The server turned down this one request, not the person. That is what a 403 means, so it is reported as one. */
const refusedError = () => new ApiError({ message: messageFromBody(403, ''), status: 403, kind: 'forbidden' });

export const session = {
  /** After a successful sign-in: keep the token in memory and remember that this browser is signed in. */
  begin(token: string) {
    accessToken = token;
    signedIn = true;
    writeHint(true);
  },
  /** Sign-out, or a session the server ended: forget the token and the hint. */
  end() {
    accessToken = null;
    signedIn = false;
    writeHint(false);
  },
  /** True while an access token is held in memory. */
  isActive() {
    return accessToken !== null;
  },
  /**
   * For code that takes several steps in a row (sign-in asks for the profile, then for admin rights): the session can end between
   * two of them, and the steps after that must not act as if it hadn't. Throws the "session has ended" error when no token is held.
   */
  assertActive() {
    if (accessToken === null) throw endedError();
  },
  /**
   * True when a refresh cookie is worth trying: this browser signed in and hasn't signed out since. A pure read.
   * The stored hint wins over memory so that a sign-out in another tab is honoured here too.
   */
  canRestore() {
    return readHint() ?? signedIn;
  },
};

/** Called when the server has ended the session: the refresh cookie was refused, or a fresh token was still rejected. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

/** Runs `listener` when another tab of this browser signs out (the hint disappears). Returns the unsubscribe function. */
export function onSignOutElsewhere(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onStorage = (event: StorageEvent) => {
    // `key === null` is localStorage.clear().
    if (event.key === null || (event.key === HINT_KEY && event.newValue !== '1')) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export type AuthMode = 'session' | 'none';
export type ResponseKind = 'json' | 'text' | 'none';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** `session` (default) sends the access token, `none` sends no Authorization header. */
  auth?: AuthMode;
  /**
   * How to read a successful response. Several endpoints return plain text (join, invitation
   * code rotation, /admin) and some return an empty body, so this is explicit per call.
   */
  response?: ResponseKind;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Lets the request finish even if the page is closed straight after it is sent. Sign-out uses it so the server always hears about it. */
  keepalive?: boolean;
}

interface Attempt {
  method: string;
  token: string | null;
  body: string | undefined;
  /** Only the sign-in calls carry cookies. */
  cookies: boolean;
  keepalive: boolean;
  signal: AbortSignal | undefined;
  timeoutMs: number;
}

interface Reply {
  status: number;
  ok: boolean;
  text: string;
}

/** One network round trip. Turns a failed or slow fetch into a readable ApiError and leaves HTTP statuses to the caller. */
async function send(path: string, { method, token, body, cookies, keepalive, signal, timeoutMs }: Attempt): Promise<Reply> {
  const headers = new Headers({ Accept: 'application/json' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body,
      signal: controller.signal,
      // Cookies are for /auth/* only: the refresh cookie is scoped to that path anyway, and every other call is authorized by the
      // header alone, so nothing can be sent on a person's behalf just by being fired from another site.
      credentials: cookies ? 'include' : 'omit',
      cache: 'no-store',
      keepalive,
    });
  } catch (error) {
    if (timedOut) {
      throw new ApiError({
        message: 'The server took too long to respond. It may be starting up, so try again in a moment.',
        status: 0,
        kind: 'timeout',
      });
    }
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError({
      message: 'Could not reach the server. Check your connection and try again.',
      status: 0,
      kind: 'network',
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  // 204 No Content: never try to parse a body. Otherwise read as text first: some endpoints send plain text, others JSON, and a
  // few send text labelled application/json, which res.json() would reject.
  const text = res.status === 204 ? '' : await res.text();
  return { status: res.status, ok: res.ok, text };
}

/** Reads the token pair the server answers /auth/login and /auth/refresh with. */
export function readLoginResponse(text: string, status: number): LoginResponse {
  try {
    const parsed = JSON.parse(text) as Partial<LoginResponse> | null;
    if (parsed && typeof parsed.accessToken === 'string' && parsed.accessToken.length > 0) {
      return { accessToken: parsed.accessToken, tokenType: parsed.tokenType ?? 'Bearer', expiresIn: Number(parsed.expiresIn ?? 0) };
    }
  } catch {
    // fall through
  }
  throw new ApiError({ message: 'The server sent a response this app could not read.', status, kind: 'unknown' });
}

/** Queues `task` behind a refresh in another tab where the browser supports Web Locks. */
function exclusively(task: () => Promise<void>): Promise<void> {
  const locks: LockManager | undefined = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? locks.request(REFRESH_LOCK, task).then(() => undefined) : task();
}

async function renewToken(): Promise<void> {
  // Checked again here, after any wait for the lock: a sign-out in another tab may have happened meanwhile.
  if (!session.canRestore()) throw signedOutError();
  const reply = await send('/auth/refresh', {
    method: 'POST',
    token: null,
    body: undefined,
    cookies: true,
    keepalive: false,
    signal: undefined,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  });
  // 401: no cookie, an expired one, or one that was already used. Either way the session is over.
  if (reply.status === 401) throw endedError();
  if (!reply.ok) throw new ApiError({ message: messageFromBody(reply.status, reply.text), status: reply.status, kind: kindForStatus(reply.status) });
  const { accessToken: token } = readLoginResponse(reply.text, reply.status);
  // Signed out while the request was in flight: don't bring the session back.
  if (!session.canRestore()) throw signedOutError();
  accessToken = token;
}

let refreshing: Promise<void> | null = null;

/**
 * Trades the refresh cookie for a new access token. Resolves once the token is in place.
 *
 * Rejects with an `unauthorized` ApiError when the session is over (the server refused the cookie, or this browser signed out),
 * and with another kind of ApiError (network, timeout, server) when the server couldn't be asked, in which case the session is
 * still intact and trying again later is fine.
 */
export function refreshSession(): Promise<void> {
  refreshing ??= (async () => {
    try {
      await exclusively(renewToken);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/**
 * Asks the server who a token belongs to (GET /users/me, which every working session can answer). `true`: the server knows it.
 * `false`: the server refused it. Anything else that goes wrong (no connection, a 5xx) says nothing about the token, so it is thrown
 * as the error it is and must not be taken for an ended session.
 */
async function serverKnowsToken(token: string): Promise<boolean> {
  const reply = await send('/users/me', {
    method: 'GET',
    token,
    body: undefined,
    cookies: false,
    keepalive: false,
    signal: undefined,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  });
  if (reply.status === 401) return false;
  if (!reply.ok) throw new ApiError({ message: messageFromBody(reply.status, reply.text), status: reply.status, kind: kindForStatus(reply.status) });
  return true;
}

/** A session request came back 401: swap the access token for a fresh one and send the request again, once. */
async function retryWithFreshToken(path: string, sentWith: string, retry: (token: string) => Promise<Reply>): Promise<Reply> {
  // Another request may have renewed the token while this one was in flight. Only refresh when nobody has.
  if (accessToken === sentWith) {
    try {
      await refreshSession();
    } catch (error) {
      if (isApiError(error) && error.kind === 'unauthorized') unauthorizedHandler?.();
      throw error;
    }
  }
  const fresh = accessToken;
  if (fresh === null) throw endedError();
  const again = await retry(fresh);
  if (again.status !== 401) return again;

  // A brand-new token was refused too. Either the session is over (the account was removed, say), or the server refused only this
  // request and said so with a 401 (see the third point at the top). The profile call can't tell those apart: it is the question.
  if (path !== '/users/me' && (await serverKnowsToken(fresh))) throw refusedError();
  unauthorizedHandler?.();
  throw endedError();
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (API_CONFIG_ERROR) {
    throw new ApiError({ message: API_CONFIG_ERROR, status: 0, kind: 'config' });
  }

  const { method = 'GET', body, auth = 'session', response = 'json', signal, timeoutMs = DEFAULT_TIMEOUT_MS, keepalive = false } = options;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const cookies = path.startsWith('/auth/');
  const attempt = (token: string | null) => send(path, { method, token, body: payload, cookies, keepalive, signal, timeoutMs });

  let reply: Reply;
  if (auth === 'session') {
    const sentWith = accessToken;
    // After a reload the token isn't in memory until the session provider has restored it, and nothing protected renders before then.
    if (sentWith === null) throw signedOutError();
    reply = await attempt(sentWith);
    if (reply.status === 401) reply = await retryWithFreshToken(path, sentWith, attempt);
  } else {
    reply = await attempt(null);
  }

  if (reply.status === 204) return undefined as T;

  if (!reply.ok) {
    const kind = kindForStatus(reply.status);
    // A session request never gets here with a 401 (it was retried above), so this is the sign-in form: wrong email or password.
    if (kind === 'unauthorized') throw new ApiError({ message: 'The email or password is incorrect.', status: 401, kind });
    throw new ApiError({ message: messageFromBody(reply.status, reply.text), status: reply.status, kind });
  }

  if (response === 'none') return undefined as T;
  if (response === 'text') return reply.text as T;
  if (!reply.text.trim()) return null as T;
  try {
    return JSON.parse(reply.text) as T;
  } catch {
    throw new ApiError({ message: 'The server sent a response this app could not read.', status: reply.status, kind: 'unknown' });
  }
}
