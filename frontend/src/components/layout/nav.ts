import { FolderKanban, LayoutDashboard, ListChecks, Settings, ShieldCheck, Sparkles, UsersRound, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Only shown to people who belong to a company. */
  needsCompany?: boolean;
  /** Only shown to global administrators. */
  adminOnly?: boolean;
  /** The assistant's entry carries its highlighter colour so it is easy to spot. */
  assist?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/tasks', label: 'My Tasks', icon: ListChecks },
  { to: '/app/assistant', label: 'Assistant', icon: Sparkles, assist: true },
  { to: '/app/team', label: 'Team', icon: UsersRound, needsCompany: true },
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/admin', label: 'Administration', icon: ShieldCheck, adminOnly: true },
];

export function visibleNav(opts: { hasCompany: boolean; isGlobalAdmin: boolean }) {
  return NAV_ITEMS.filter((item) => (!item.needsCompany || opts.hasCompany) && (!item.adminOnly || opts.isGlobalAdmin));
}
