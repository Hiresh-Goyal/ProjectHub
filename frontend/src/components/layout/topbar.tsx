import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMotionValueEvent, useScroll } from 'motion/react';
import { ChevronRight, LogOut, Menu, Search, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { useSession } from '@/auth/auth-provider';
import { usePageMetaValue } from '@/hooks/use-page-meta';
import { COMPANY_ROLE_META } from '@/lib/domain';
import { searchShortcutLabel } from '@/lib/platform';
import { cn } from '@/lib/utils';

function Breadcrumbs() {
  const { title, crumbs } = usePageMetaValue();
  const trail = crumbs.length > 0 ? crumbs : title ? [{ label: title }] : [];
  if (trail.length === 0) return <div />;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {trail.map((crumb, index) => {
          const last = index === trail.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && <ChevronRight className="size-3.5 shrink-0 text-subtle" aria-hidden />}
              <li className={last ? 'min-w-0' : 'hidden min-w-0 sm:block'}>
                {crumb.to && !last ? (
                  <Link to={crumb.to} className="rounded-sm text-muted-foreground transition-colors hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className="block truncate font-semibold text-foreground">
                    {crumb.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

function ProfileMenu() {
  const { user, signOut, isGlobalAdmin } = useSession();
  const navigate = useNavigate();
  const roleLine = user.companyRole ? COMPANY_ROLE_META[user.companyRole].label : isGlobalAdmin ? 'Global administrator' : 'No company yet';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open profile menu"
          className="rounded-full transition-opacity hover:opacity-85 focus-visible:outline-offset-4"
        >
          <Avatar name={user.name} seed={user.id} size="md" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuLabel className="grid gap-0.5 py-2">
          <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          <span className="truncate text-xs font-normal text-subtle">
            {user.companyName ? `${user.companyName} · ${roleLine}` : roleLine}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/app/settings')}>
          <Settings aria-hidden /> Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            toast.success('Signed out');
          }}
        >
          <LogOut aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface TopbarProps {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

export function Topbar({ onOpenMenu, onOpenSearch }: TopbarProps) {
  // The bar's bottom line only appears once content slides beneath it.
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 4));

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-md transition-[border-color] duration-300 sm:px-6 lg:px-8',
        scrolled ? 'border-border' : 'border-transparent',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={onOpenMenu} aria-label="Open navigation menu">
          <Menu aria-hidden />
        </Button>
        <Breadcrumbs />
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          aria-keyshortcuts="Control+K Meta+K"
          className="hidden h-9 w-60 items-center gap-2.5 rounded-lg border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground md:flex lg:w-72"
        >
          <Search className="size-4 text-subtle" aria-hidden />
          <span>Search…</span>
          <kbd className="ml-auto rounded border bg-background px-1.5 py-0.5 font-mono text-[11px] font-medium">{searchShortcutLabel()}</kbd>
        </button>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onOpenSearch} aria-label="Search">
          <Search aria-hidden />
        </Button>
        <ThemeToggle />
        <ProfileMenu />
      </div>
    </header>
  );
}
