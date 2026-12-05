import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

/**
 * React Router 7 applies navigations inside a transition, so `useSearchParams` can trail a write by
 * a few frames, and its functional updater receives that trailing value. Two writes in quick
 * succession ("Clear filters", then switch the layout) would then undo each other.
 *
 * Writes made through `write` start from the newest search string requested in the last second
 * (on the same page) and otherwise from the address bar, so each one builds on the last.
 */
let lastWrite: { path: string; search: string; at: number } | null = null;
const FRESH_MS = 1000;

export function useUrlParams() {
  const [params, setParams] = useSearchParams();

  const write = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      const path = window.location.pathname;
      const now = Date.now();
      const fresh = lastWrite !== null && lastWrite.path === path && now - lastWrite.at < FRESH_MS;
      const next = new URLSearchParams(fresh ? lastWrite!.search : window.location.search);
      mutate(next);
      lastWrite = { path, search: next.toString(), at: now };
      setParams(next, { replace: true });
    },
    [setParams],
  );

  return [params, write] as const;
}
