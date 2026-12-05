import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { HubOutline } from '@/components/brand/hub-outline';
import { Logo } from '@/components/brand/logo';
import { ProjectStatusGlyph, TaskStatusGlyph } from '@/components/domain/glyphs';
import { ThemeToggle } from '@/components/theme-toggle';
import { PROJECT_STATUS_META, TASK_STATUS_META, TASK_STATUS_ORDER } from '@/lib/domain';
import { PROJECT_STATUSES } from '@/api/types';
import { useDocumentTitle } from '@/hooks/use-page-meta';
import { EASE_OUT_QUINT } from '@/lib/motion';

interface AuthLayoutProps {
  title: string;
  description: string;
  pageTitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * The side panel is always dark (the `dark` class re-points the colour tokens inside it): a drawing of the
 * hub the product is named after, with the product's own vocabulary underneath rather than decoration.
 */
function HubPanel() {
  return (
    <div className="dark relative hidden flex-1 flex-col justify-between gap-6 overflow-hidden border-l bg-card px-12 py-12 text-foreground lg:sticky lg:top-0 lg:flex lg:h-dvh xl:px-16">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_OUT_QUINT, delay: 0.1 }}
        className="grid max-w-md gap-4"
      >
        <h2 className="font-display text-4xl font-bold leading-[1.08] tracking-tight">One hub for your company’s projects, people and tasks.</h2>
        <p className="text-muted-foreground">Projects have real owners, tasks move across a board, and the assistant helps decide what to do next.</p>
      </motion.div>

      <div className="grid min-h-0 flex-1 place-items-center">
        <HubOutline className="max-h-full max-w-md" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_OUT_QUINT, delay: 0.25 }}
        className="grid max-w-xl gap-6"
      >
        <section aria-labelledby="proj-states" className="grid gap-3">
          <h2 id="proj-states" className="text-sm font-semibold text-muted-foreground">
            Every project is in one of four states
          </h2>
          <ul className="flex flex-wrap gap-2">
            {PROJECT_STATUSES.map((status) => {
              const meta = PROJECT_STATUS_META[status];
              return (
                <li key={status} className={`tone ${meta.tone} inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold`}>
                  <ProjectStatusGlyph status={status} />
                  {meta.label}
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-labelledby="task-states" className="grid gap-3">
          <h2 id="task-states" className="text-sm font-semibold text-muted-foreground">
            Tasks move left to right
          </h2>
          <ol className="flex flex-wrap items-center gap-2">
            {TASK_STATUS_ORDER.map((status, index) => {
              const meta = TASK_STATUS_META[status];
              return (
                <li key={status} className="flex items-center gap-2">
                  {index > 0 && <span aria-hidden className="h-px w-5 bg-border-strong" />}
                  <span className={`tone ${meta.tone} inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold`}>
                    <TaskStatusGlyph status={status} />
                    {meta.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </motion.div>
    </div>
  );
}

export function AuthLayout({ title, description, pageTitle, children, footer }: AuthLayoutProps) {
  useDocumentTitle(pageTitle);
  return (
    <div className="flex min-h-dvh">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <Logo />
          <ThemeToggle />
        </header>
        <main id="main" className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[26rem]"
          >
            <div className="mb-8 grid gap-2">
              <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
              <p className="text-muted-foreground">{description}</p>
            </div>
            {children}
            <div className="mt-8 text-center text-sm text-muted-foreground">{footer}</div>
          </motion.div>
        </main>
      </div>
      <HubPanel />
    </div>
  );
}
