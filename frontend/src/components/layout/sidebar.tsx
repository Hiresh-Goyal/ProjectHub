import { useId } from 'react';
import { NavLink, Link } from 'react-router';
import { motion } from 'motion/react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Tooltip } from '@/components/ui/tooltip';
import { useSession } from '@/auth/auth-provider';
import { COMPANY_ROLE_META } from '@/lib/domain';
import { cn } from '@/lib/utils';
import { visibleNav, type NavItem } from './nav';

export const SIDEBAR_EXPANDED = 256;
export const SIDEBAR_COLLAPSED = 68;

interface NavItemLinkProps {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
  /** Keeps the sliding highlight of the desktop sidebar apart from the one in the phone drawer. */
  scope: string;
}

function NavItemLink({ item, collapsed, onNavigate, scope }: NavItemLinkProps) {
  const Icon = item.icon;
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            // One highlight that slides from the old page to the new one. `position` only: the sidebar can change width
            // while collapsing, and the highlight just follows its link instead of stretching.
            <motion.span
              layoutId={`nav-highlight-${scope}`}
              layout="position"
              aria-hidden
              className="absolute inset-0 rounded-lg bg-accent"
              transition={{ type: 'spring', duration: 0.42, bounce: 0.12 }}
            />
          )}
          {item.assist ? (
            <span aria-hidden className="fill-assist relative grid size-[22px] shrink-0 place-items-center rounded-md">
              <Icon className="size-3.5" />
            </span>
          ) : (
            <Icon className={cn('relative size-[18px] shrink-0 transition-colors', isActive ? 'text-primary' : 'text-subtle group-hover:text-foreground')} aria-hidden />
          )}
          {!collapsed && <span className="relative truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );
  return collapsed ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

/** Company identity: this backend has exactly one company per user, so there is nothing to switch. */
function WorkspaceIdentity({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { user, isGlobalAdmin } = useSession();
  const hasCompany = user.companyId !== null;
  const name = hasCompany ? (user.companyName ?? 'Your company') : 'ProjectHub';
  const sub = hasCompany ? (user.companyRole ? COMPANY_ROLE_META[user.companyRole].label : '') : isGlobalAdmin ? 'Global administrator' : '';

  const body = (
    <span className={cn('flex items-center gap-3 rounded-lg border bg-background p-2 transition-colors hover:bg-accent/60', collapsed && 'justify-center border-transparent bg-transparent p-1')}>
      <span className="tone tone-primary grid size-8 shrink-0 place-items-center rounded-md font-display text-sm font-bold">
        {name.trim().charAt(0).toUpperCase() || 'P'}
      </span>
      {!collapsed && (
        <span className="grid min-w-0 text-left leading-tight">
          <span className="truncate text-sm font-semibold">{name}</span>
          {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
        </span>
      )}
    </span>
  );

  const to = hasCompany ? '/app/team' : '/app/admin';
  return (
    <Tooltip content={`${name}${sub ? ` · ${sub}` : ''}`} side="right" disabled={!collapsed}>
      <Link to={to} onClick={onNavigate} aria-label={`Workspace: ${name}`} className="block rounded-lg">
        {body}
      </Link>
    </Tooltip>
  );
}

/** A small heading above a group of links. When the sidebar is narrow it becomes a hairline, so the groups stay apart. */
function GroupLabel({ children, collapsed }: { children: string; collapsed: boolean }) {
  return collapsed ? (
    <span aria-hidden className="mx-3 mb-1 mt-0.5 block h-px bg-border" />
  ) : (
    <p aria-hidden className="px-3 pb-1.5 text-xs font-semibold text-subtle">
      {children}
    </p>
  );
}

interface SidebarContentProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

/** Shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ collapsed, onNavigate }: SidebarContentProps) {
  const { user, isGlobalAdmin } = useSession();
  const scope = useId();
  const items = visibleNav({ hasCompany: user.companyId !== null, isGlobalAdmin });
  const main = items.filter((i) => !i.adminOnly);
  const admin = items.filter((i) => i.adminOnly);

  return (
    <div className="flex h-full flex-col gap-5 p-3">
      <div className={cn('flex h-9 items-center', collapsed ? 'justify-center' : 'px-2')}>
        <Logo to="/app" markOnly={collapsed} onClick={onNavigate} />
      </div>
      <WorkspaceIdentity collapsed={collapsed} onNavigate={onNavigate} />
      <nav aria-label="Main" className="grid gap-0.5">
        <GroupLabel collapsed={collapsed}>Workspace</GroupLabel>
        {main.map((item) => (
          <NavItemLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} scope={scope} />
        ))}
      </nav>
      {admin.length > 0 && (
        <nav aria-label="Administration" className="grid gap-0.5">
          <GroupLabel collapsed={collapsed}>Administration</GroupLabel>
          {admin.map((item) => (
            <NavItemLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} scope={scope} />
          ))}
        </nav>
      )}
    </div>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <motion.aside
      aria-label="Sidebar"
      initial={false}
      animate={{ width: collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED }}
      transition={{ type: 'spring', duration: 0.38, bounce: 0 }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r bg-card lg:flex"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <SidebarContent collapsed={collapsed} />
      </div>
      <div className={cn('border-t p-3', collapsed && 'flex justify-center')}>
        <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className={cn(
              'flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground',
              collapsed ? 'w-9 justify-center px-0' : 'w-full',
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" aria-hidden /> : <PanelLeftClose className="size-[18px]" aria-hidden />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </Tooltip>
      </div>
    </motion.aside>
  );
}
