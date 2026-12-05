import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'projecthub.theme';

export interface ThemeChangeOptions {
  /** Where the new theme starts to spread from, in viewport pixels. Defaults to the middle of the screen. */
  origin?: { x: number; y: number };
}

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference, options?: ThemeChangeOptions) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStored(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // Storage can be unavailable (private mode, blocked cookies). Fall back to the system theme.
  }
  return 'system';
}

const systemPrefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { ready: Promise<void> } };

/**
 * Switches the page to `resolved`. Where the browser supports view transitions the new theme is revealed by a
 * circle that grows from `origin`, like ink spreading across the page. Everywhere else, and for anyone who asks
 * for less motion, the change is instant.
 */
function revealTheme(resolved: ResolvedTheme, commit: () => void, origin: { x: number; y: number } | undefined) {
  const doc = document as ViewTransitionDocument;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || calm) {
    commit();
    return;
  }
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 3;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const transition = doc.startViewTransition(() => {
    // The new look has to be on screen by the time this callback returns, so don't wait for an effect.
    applyTheme(resolved);
    flushSync(commit);
  });
  transition.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {
      // The transition was skipped (for example the tab was hidden). The theme is already applied.
    });
}

/** The theme preference is the only thing persisted client-side. Credentials never are. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(readStored);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: ResolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback(
    (next: ThemePreference, options?: ThemeChangeOptions) => {
      const nextResolved: ResolvedTheme = next === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : next;
      const commit = () => setThemeState(next);
      if (nextResolved === resolvedTheme) commit();
      else revealTheme(nextResolved, commit, options?.origin);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore: the preference still applies for this page view.
      }
    },
    [resolvedTheme],
  );

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
