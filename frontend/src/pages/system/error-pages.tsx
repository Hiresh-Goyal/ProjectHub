import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { ArrowLeft, RotateCw } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { ProjectStatusGlyph } from '@/components/domain/glyphs';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/auth-provider';
import { useDocumentTitle } from '@/hooks/use-page-meta';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/** "404" and "403" with the zero drawn as a status glyph, matching the rest of the product. */
function CodeMark({ digits, glyph }: { digits: [string, string]; glyph: 'PLANNING' | 'ON_HOLD' }) {
  return (
    <p aria-hidden className="flex items-center justify-center font-display text-[clamp(5rem,18vw,9rem)] font-bold leading-none tracking-tighter text-foreground/90">
      <span>{digits[0]}</span>
      <ProjectStatusGlyph status={glyph} className="mx-[0.04em] size-[0.78em] text-primary" />
      <span>{digits[1]}</span>
    </p>
  );
}

interface SystemPageProps {
  embedded?: boolean;
  code: ReactNode;
  title: string;
  description: string;
  actions: ReactNode;
}

function SystemPage({ embedded, code, title, description, actions }: SystemPageProps) {
  return (
    <div className={cn('flex flex-col', embedded ? 'min-h-[60dvh]' : 'min-h-dvh')}>
      {!embedded && (
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <Logo />
          <ThemeToggle />
        </header>
      )}
      <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12 text-center">
        {code}
        <div className="grid max-w-md gap-2">
          <h1 className="font-display text-2xl font-semibold">{title}</h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">{actions}</div>
      </main>
    </div>
  );
}

export function NotFoundPage({ embedded = false }: { embedded?: boolean }) {
  useDocumentTitle('Page not found');
  const { user } = useAuth();
  return (
    <SystemPage
      embedded={embedded}
      code={<CodeMark digits={['4', '4']} glyph="PLANNING" />}
      title="This page doesn’t exist"
      description="The link may be mistyped, or the page may have moved. Nothing was lost."
      actions={
        <Button asChild>
          <Link to={user ? '/app' : '/'}>
            <ArrowLeft aria-hidden /> {user ? 'Back to dashboard' : 'Back to home'}
          </Link>
        </Button>
      }
    />
  );
}

export function AccessDenied({ embedded = true }: { embedded?: boolean }) {
  useDocumentTitle('Access denied');
  return (
    <SystemPage
      embedded={embedded}
      code={<CodeMark digits={['4', '3']} glyph="ON_HOLD" />}
      title="You don’t have access to this page"
      description="Your role doesn’t include this area. If you think that’s a mistake, ask a company admin or a global administrator."
      actions={
        <Button asChild variant="outline">
          <Link to="/app">
            <ArrowLeft aria-hidden /> Back to dashboard
          </Link>
        </Button>
      }
    />
  );
}

/** Router-level error boundary for render errors and failed lazy loads. */
export function RouteError() {
  const error = useRouteError();
  useDocumentTitle('Something went wrong');
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error && import.meta.env.DEV
      ? error.message
      : null;

  return (
    <SystemPage
      code={<CodeMark digits={['5', '0']} glyph="ON_HOLD" />}
      title="Something broke on this screen"
      description={
        detail
          ? `The page hit an unexpected error (${detail}). Reloading usually fixes it.`
          : 'The page hit an unexpected error. Reloading usually fixes it.'
      }
      actions={
        <>
          <Button onClick={() => window.location.reload()}>
            <RotateCw aria-hidden /> Reload
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
          </Button>
        </>
      }
    />
  );
}
