import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { CornerDownLeft, FolderKanban, ListChecks, LogOut, Moon, Search, Sparkles, Sun, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useSession } from '@/auth/auth-provider';
import { useProjects } from '@/hooks/use-projects';
import { useTasks } from '@/hooks/use-tasks';
import { projectKey, taskKey } from '@/lib/domain';
import { popMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme/theme-provider';
import { visibleNav } from './nav';

type Group = 'Go to' | 'Projects' | 'Tasks' | 'Actions';
const GROUP_ORDER: readonly Group[] = ['Go to', 'Projects', 'Tasks', 'Actions'];

/** How many results each group shows: a short menu before you type, a few more matches once you do. */
const LIMITS = {
  idle: { 'Go to': 8, Projects: 5, Tasks: 0, Actions: 4 },
  searching: { 'Go to': 6, Projects: 6, Tasks: 6, Actions: 6 },
} as const satisfies Record<string, Record<Group, number>>;

interface Command {
  id: string;
  group: Group;
  label: string;
  hint?: string | undefined;
  icon: LucideIcon;
  /** Extra words that should find this command. */
  keywords?: string | undefined;
  run: () => void;
}

function matches(command: Command, tokens: string[]) {
  const text = `${command.label} ${command.hint ?? ''} ${command.keywords ?? ''}`.toLowerCase();
  return tokens.every((token) => text.includes(token));
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border bg-card px-1 font-mono text-[11px] font-medium text-muted-foreground">
      {children}
    </kbd>
  );
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { user, isGlobalAdmin, signOut } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const projects = useProjects();
  const tasks = useTasks();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const commands = useMemo<Command[]>(() => {
    const go = (to: string) => () => navigate(to);
    const projectNames = new Map((projects.data ?? []).map((project) => [project.id, project.name]));
    const dark = resolvedTheme === 'dark';
    return [
      ...visibleNav({ hasCompany: user.companyId !== null, isGlobalAdmin }).map<Command>((item) => ({
        id: `page:${item.to}`,
        group: 'Go to',
        label: item.label,
        icon: item.icon,
        run: go(item.to),
      })),
      ...(projects.data ?? []).map<Command>((project) => ({
        id: `project:${project.id}`,
        group: 'Projects',
        label: project.name,
        hint: projectKey(project.id),
        icon: FolderKanban,
        run: go(`/app/projects/${project.id}`),
      })),
      ...(tasks.data ?? []).map<Command>((task) => ({
        id: `task:${task.id}`,
        group: 'Tasks',
        label: task.title,
        hint: `${taskKey(task.id)} · ${projectNames.get(task.projectId) ?? 'Project'}`,
        keywords: task.description ?? undefined,
        icon: ListChecks,
        run: go(`/app/projects/${task.projectId}?tab=tasks`),
      })),
      { id: 'action:assistant', group: 'Actions', label: 'Ask the assistant', keywords: 'ai chat help', icon: Sparkles, run: go('/app/assistant') },
      {
        id: 'action:theme',
        group: 'Actions',
        label: dark ? 'Switch to the light theme' : 'Switch to the dark theme',
        keywords: 'theme appearance dark light mode',
        icon: dark ? Sun : Moon,
        run: () => setTheme(dark ? 'light' : 'dark'),
      },
      {
        id: 'action:sign-out',
        group: 'Actions',
        label: 'Sign out',
        icon: LogOut,
        run: () => {
          signOut();
          toast.success('Signed out');
        },
      },
    ];
  }, [navigate, user.companyId, isGlobalAdmin, projects.data, tasks.data, resolvedTheme, setTheme, signOut]);

  const rows = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const limits = tokens.length > 0 ? LIMITS.searching : LIMITS.idle;
    let index = 0;
    return GROUP_ORDER.map((group) => ({
      group,
      items: commands
        .filter((command) => command.group === group && matches(command, tokens))
        .slice(0, limits[group])
        .map((command) => ({ command, index: index++ })),
    })).filter((row) => row.items.length > 0);
  }, [commands, query]);

  const count = rows.reduce((total, row) => total + row.items.length, 0);
  const activeIndex = Math.min(active, Math.max(count - 1, 0));
  const optionId = (index: number) => `${listId}-option-${index}`;

  useEffect(() => {
    document.getElementById(`${listId}-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [listId, activeIndex]);

  const run = (command: Command) => {
    onClose();
    command.run();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (count === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + count) % count);
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      const chosen = rows.flatMap((row) => row.items).find((item) => item.index === activeIndex);
      if (chosen) {
        event.preventDefault();
        run(chosen.command);
      }
    }
  };

  return (
    <>
      <div className="flex h-14 items-center gap-3 border-b px-4">
        <Search className="size-[18px] shrink-0 text-subtle" aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={count > 0 ? optionId(activeIndex) : undefined}
          aria-autocomplete="list"
          aria-label="Search projects, tasks and pages"
          placeholder="Search projects, tasks and pages"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-subtle"
        />
        <span aria-hidden className="hidden sm:block">
          <Kbd>Esc</Kbd>
        </span>
      </div>

      <div id={listId} role="listbox" aria-label="Results" className="max-h-[min(24rem,58dvh)] overflow-y-auto p-2">
        {rows.map((row) => (
          <div key={row.group} role="group" aria-label={row.group} className="pb-1">
            <p aria-hidden className="px-3 pb-1 pt-2 text-xs font-semibold text-subtle">
              {row.group}
            </p>
            {row.items.map(({ command, index }) => {
              const Icon = command.icon;
              const current = index === activeIndex;
              return (
                <div
                  key={command.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={current}
                  onMouseMove={() => setActive(index)}
                  onClick={() => run(command)}
                  className={cn('flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm transition-colors', current ? 'bg-accent' : '')}
                >
                  <Icon className={cn('size-4 shrink-0', current ? 'text-primary' : 'text-subtle')} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{command.label}</span>
                  {command.hint && <span className="hidden shrink-0 truncate text-xs text-subtle sm:block sm:max-w-[45%]">{command.hint}</span>}
                  <CornerDownLeft className={cn('size-3.5 shrink-0 text-subtle transition-opacity', current ? 'opacity-100' : 'opacity-0')} aria-hidden />
                </div>
              );
            })}
          </div>
        ))}
        {count === 0 && <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing matches “{query.trim()}”.</p>}
      </div>
      <p role="status" className="sr-only">
        {count === 0 ? 'No results' : `${count} ${count === 1 ? 'result' : 'results'}`}
      </p>

      <div aria-hidden className="hidden items-center gap-5 border-t bg-muted/50 px-4 py-2.5 text-xs text-subtle sm:flex">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> to move
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>
            <CornerDownLeft className="size-3" />
          </Kbd>{' '}
          to open
        </span>
      </div>
    </>
  );
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Search for anything and jump to it from the keyboard (Ctrl or ⌘ plus K). It lists pages, projects
 * and tasks the person can already see, plus a few actions. The data loads the first time it opens.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  // The element that had focus before the palette opened, so focus can go back to it afterwards.
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const enter = popMotion(Boolean(useReducedMotion()));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-[var(--scrim)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              />
            </DialogPrimitive.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center px-3 pt-[10dvh] sm:pt-[14dvh]">
              <DialogPrimitive.Content
                asChild
                forceMount
                aria-describedby={undefined}
                onOpenAutoFocus={() => {
                  // Runs just before focus moves into the palette, so the active element is still the one to go back to.
                  returnFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                }}
                onCloseAutoFocus={(event) => {
                  // Radix only sends focus back to its own trigger, and the palette has none (a shortcut and two
                  // buttons open it). Do it by hand, unless something else has already taken focus in the meantime.
                  event.preventDefault();
                  const target = returnFocusTo.current;
                  const free = document.activeElement === null || document.activeElement === document.body;
                  if (free && target?.isConnected) target.focus();
                }}
              >
                <motion.div
                  className="pointer-events-auto w-full max-w-xl overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-pop"
                  initial={enter.initial}
                  animate={enter.animate}
                  exit={enter.exit}
                  transition={enter.transition}
                >
                  <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
                  <PaletteBody onClose={() => onOpenChange(false)} />
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
