import { Link } from 'react-router';
import { GithubMark } from '@/components/brand/github-mark';
import { Logo } from '@/components/brand/logo';
import { REPO_URL } from '@/lib/env';
import { LANDING_LINKS } from './nav';

export function Footer({ signedIn }: { signedIn: boolean }) {
  return (
    <footer>
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto]">
        <div className="grid content-start gap-3">
          <Logo />
          <p className="max-w-sm text-sm text-muted-foreground">Projects, tasks and teammates in one place, with an assistant that suggests and you decide.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-start gap-x-8 gap-y-3 text-sm">
          {LANDING_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="font-medium text-muted-foreground transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
          <Link to={signedIn ? '/app' : '/login'} className="font-medium text-muted-foreground transition-colors hover:text-foreground">
            {signedIn ? 'Open app' : 'Sign in'}
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <GithubMark className="size-4" /> GitHub
          </a>
        </nav>
      </div>
      <div className="border-t">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-subtle sm:px-6">© {new Date().getFullYear()} ProjectHub</p>
      </div>
    </footer>
  );
}
