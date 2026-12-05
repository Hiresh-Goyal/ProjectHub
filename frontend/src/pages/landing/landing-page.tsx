import { useAuth } from '@/auth/auth-provider';
import { useDocumentTitle } from '@/hooks/use-page-meta';
import { Footer } from './footer';
import { Nav } from './nav';
import { AssistantDemo } from './sections/assistant-demo';
import { Closing } from './sections/closing';
import { Hero } from './sections/hero';
import { Product } from './sections/product';
import { Roles } from './sections/roles';

export function LandingPage() {
  useDocumentTitle('');
  const { user, boot } = useAuth();
  // While a stored session is being checked, assume it is valid so the nav doesn't flip after load.
  const signedIn = user !== null || boot !== 'ready';

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Nav signedIn={signedIn} />
      <main id="main">
        <Hero signedIn={signedIn} />
        <Product />
        <AssistantDemo />
        <Roles />
        <Closing signedIn={signedIn} />
      </main>
      <Footer signedIn={signedIn} />
    </div>
  );
}
