export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'config'
  | 'bad-request'
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'server'
  | 'unknown';

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;

  constructor(init: { message: string; status: number; kind: ApiErrorKind }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.kind = init.kind;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Try again.') {
  if (isApiError(error)) return error.message;
  if (error instanceof Error && error.name !== 'AbortError' && error.message) return error.message;
  return fallback;
}

export function kindForStatus(status: number): ApiErrorKind {
  if (status === 400) return 'bad-request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not-found';
  if (status === 409) return 'conflict';
  if (status >= 500) return 'server';
  return 'unknown';
}

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Some of the information is missing or invalid. Check the form and try again.',
  401: 'Your sign-in details were not accepted. Sign in again to continue.',
  403: 'You do not have permission to do that.',
  404: 'That could not be found. It may have been removed.',
  409: 'That conflicts with something that already exists.',
  500: 'The server ran into a problem. Try again in a moment.',
};

/**
 * Reasons the backend sends that read badly on their own, in the app's own words. They are matched against the whole message,
 * so a reason that merely contains one of these is left alone. Most of these only show up when a screen was out of date,
 * because the interface already hides the action from people who may not take it.
 */
const FRIENDLY_REASONS: Readonly<Record<string, string>> = {
  'Origin not allowed':
    'The server doesn’t accept sign-ins from this web address. The address has to be listed in the server’s FRONTEND_URL setting.',
  'You are not assigned to this task': 'Only people assigned to this task can change its status.',
  'You are not a member of this project': 'Only members of this project can change a task’s status.',
  'User is not a member of your company.': 'That person isn’t a member of your company.',
};

const friendly = (reason: string) => FRIENDLY_REASONS[reason] ?? reason;

/** Turns an error response body (JSON or plain text) into a safe, user-facing message. */
export function messageFromBody(status: number, bodyText: string): string {
  const fallback = DEFAULT_MESSAGES[status] ?? (status >= 500 ? DEFAULT_MESSAGES[500]! : 'The request failed.');
  const trimmed = bodyText.trim();
  if (!trimmed) return fallback;

  // 5xx bodies can carry stack-trace-like text; never surface them.
  if (status >= 500) return DEFAULT_MESSAGES[500]!;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const candidate = typeof record.message === 'string' ? record.message.trim() : '';
      if (candidate) return friendly(candidate);
    }
    return fallback;
  } catch {
    // Plain text body. Ignore HTML error pages and very long strings.
    if (trimmed.startsWith('<') || trimmed.length > 300) return fallback;
    return friendly(trimmed);
  }
}
