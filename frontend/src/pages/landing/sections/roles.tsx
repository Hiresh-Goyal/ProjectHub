import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Minus, UserRound } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import { ABILITIES, ROLES, abilitiesFor, countAllowed, type Ability, type Level, type RoleId } from './roles-data';

const SHIFT = { type: 'spring', stiffness: 420, damping: 38, mass: 0.8 } as const;

const LEVEL_LOOK: Record<Level, { Icon: typeof Check; badge: string; sr: string }> = {
  yes: { Icon: Check, badge: 'bg-status-active/15 text-status-active', sr: 'Allowed.' },
  own: { Icon: UserRound, badge: 'bg-primary/15 text-primary', sr: 'Allowed, with a limit.' },
  no: { Icon: Minus, badge: 'bg-muted text-subtle', sr: 'Not allowed.' },
};

function AbilityRow({ ability, role }: { ability: Ability; role: RoleId }) {
  const level = ability.level[role];
  const note = level === 'no' ? undefined : ability.note?.[role];
  const { Icon, badge, sr } = LEVEL_LOOK[level];
  return (
    <motion.li layout="position" transition={SHIFT} className={cn('flex items-start gap-3 px-4 py-3 sm:px-5', level === 'no' && 'text-muted-foreground')}>
      <span aria-hidden className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', badge)}>
        <Icon className="size-3.5" strokeWidth={2.5} />
      </span>
      <div className="min-w-0">
        <p className={cn('text-[15px] leading-snug', level === 'no' ? 'font-normal' : 'font-medium')}>
          {ability.action}
          <span className="sr-only"> {sr}</span>
        </p>
        {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      </div>
    </motion.li>
  );
}

export function Roles() {
  const [role, setRole] = useState<RoleId>('member');
  const info = ROLES.find((candidate) => candidate.id === role)!;
  const allowed = countAllowed(role);

  return (
    <section id="roles" aria-labelledby="roles-title" className="scroll-mt-16 border-t bg-card/50">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16 lg:py-28">
        <div className="grid content-start gap-3">
          <h2 id="roles-title" className="font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-4xl">
            Access that follows the role.
          </h2>
          <p className="text-muted-foreground">
            Everyone belongs to a company as either an admin or a member. On a given project, the person who owns it gets the same powers as the company admin.
          </p>
          <p className="text-sm text-subtle">
            Separately, a small number of global administrators can manage every company. That role is granted outside any single company and isn’t shown here.
          </p>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          <div className="grid gap-4 border-b p-4 sm:p-5">
            <SegmentedControl
              aria-label="Pick a role"
              value={role}
              onValueChange={setRole}
              options={ROLES.map((candidate) => ({ value: candidate.id, label: candidate.short }))}
              className="w-fit"
            />
            <div aria-live="polite" className="grid gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-display text-xl font-semibold">{info.name}</h3>
                <p className="tabular text-sm font-medium text-muted-foreground">
                  {allowed} of {ABILITIES.length} actions
                </p>
              </div>
              <p className="text-muted-foreground">{info.summary}</p>
            </div>
          </div>
          <ul role="list" className="divide-y">
            {abilitiesFor(role).map((ability) => (
              <AbilityRow key={ability.id} ability={ability} role={role} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
