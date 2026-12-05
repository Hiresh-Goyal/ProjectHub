import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './errors';

/**
 * Retry only transient failures once. Client errors (400/401/403/404/409) are answers, not
 * glitches, so retrying them would just delay the message the person needs.
 */
function shouldRetry(failureCount: number, error: unknown) {
  if (isApiError(error) && (error.kind === 'network' || error.kind === 'timeout' || error.kind === 'server')) {
    return failureCount < 1;
  }
  return false;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
      },
      mutations: { retry: false },
    },
  });
}
