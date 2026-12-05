import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { GithubMark } from '@/components/brand/github-mark';
import { Logo } from '@/components/brand/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { REPO_URL } from '@/lib/env';
import { cn } from '@/lib/utils';

export const LANDING_LINKS = [
  { href: '#product', label: 'Product' },
  { href: '#assistant', label: 'Assistant' },
  { href: '#roles', label: 'Roles' },
] as const;

/** True once the page has scrolled a few pixels, so the bar can firm up from see-through to a frosted strip. */
function useScrolled() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener('scroll', notify, { passive: true });
      return () => window.removeEventListener('scroll', notify);
    },
    () => window.scrollY > 8,
    () => false,
  );
}

export function Nav({ signedIn }: { signedIn: boolean }) {
  const scrolled = useScrolled();
  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled ? 'border-border bg-background/80 backdrop-blur-md' : 'border-transparent bg-transparent',
      )}
    >
      <nav aria-label="Primary" className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <ul className="hidden items-center gap-1 md:flex">
            {LANDING_LINKS.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="ProjectHub on GitHub (opens in a new tab)"
            className="hidden size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:grid"
          >
            <GithubMark className="size-[18px]" />
          </a>
          <ThemeToggle />
          {signedIn ? (
            <Button asChild size="sm">
              <Link to="/app">
                Open app <ArrowRight aria-hidden />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/register">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
