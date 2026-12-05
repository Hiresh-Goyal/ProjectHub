import { useRef, type ReactNode, type RefObject } from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import { ArrowUp, Check, Sparkles } from 'lucide-react';
import type { TaskPriority, TaskStatus } from '@/api/types';
import { DueChip, PriorityBadge, ProjectStatusBadge } from '@/components/domain/badges';
import { TaskStatusGlyph } from '@/components/domain/glyphs';
import { buttonVariants } from '@/components/ui/button';
import { TASK_STATUS_META, TASK_STATUS_TEXT } from '@/lib/domain';
import { toDateOnly } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useScrollMap, useScrollRamp } from '../scroll-map';
import { DEMO_SUGGESTIONS, QUESTION, T, type DemoSuggestion } from './demo-timeline';
import { STAGE_PROJECT, STAGE_TASKS, type StageTask } from './stage-data';

/** The size the demo is laid out at. It is scaled to fit its column, so every cursor position is the same at any width. */
export const CANVAS = { width: 880, height: 580, chatWidth: 400 } as const;

type Progress = MotionValue<number>;
type Span = readonly [number, number];
type Anchors = RefObject<Map<string, HTMLElement>>;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (t: number) => t * t * (3 - 2 * t);

function dueDate(offset: number | null) {
  if (offset === null) return null;
  const now = new Date();
  return toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

/** Fades a block in (and lets it settle into place) over a stretch of the scroll. It keeps its space the whole time, so nothing shifts. */
function Appear({ progress, at, rise = 8, className, children }: { progress: Progress; at: Span; rise?: number; className?: string; children: ReactNode }) {
  const t = useScrollRamp(progress, at);
  const y = useTransform(t, [0, 1], [rise, 0]);
  return (
    <motion.div style={{ opacity: t, y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Two looks for the same spot: `before` fades out as `after` fades in. */
function Swap({ progress, at, before, after }: { progress: Progress; at: Span; before: ReactNode; after: ReactNode }) {
  const t = useScrollRamp(progress, at);
  const gone = useTransform(t, (v) => 1 - v);
  return (
    <div className="grid">
      <motion.div style={{ opacity: gone }} className="[grid-area:1/1]">
        {before}
      </motion.div>
      <motion.div style={{ opacity: t }} className="[grid-area:1/1]">
        {after}
      </motion.div>
    </div>
  );
}

/** Remembers the elements the cursors travel between, by name. */
function useAnchors(): { anchors: Anchors; anchor: (key: string) => (el: HTMLElement | null) => void } {
  const anchors = useRef(new Map<string, HTMLElement>());
  const anchor = (key: string) => (el: HTMLElement | null) => {
    if (el) anchors.current.set(key, el);
    else anchors.current.delete(key);
  };
  return { anchors, anchor };
}

interface Stop {
  at: number;
  anchor: string;
  /** Offsets inside the element, in canvas px. The default is its middle. */
  dx?: number;
  dy?: number;
}

/** A cursor path through named elements. Positions are measured live, so the path follows the layout. */
function useCursorPath(progress: Progress, canvas: RefObject<HTMLDivElement | null>, anchors: Anchors, stops: readonly Stop[]) {
  const read = (stop: Stop) => {
    const root = canvas.current;
    const el = anchors.current.get(stop.anchor);
    if (!root || !el) return null;
    const box = root.getBoundingClientRect();
    const scale = box.width / root.offsetWidth || 1;
    const rect = el.getBoundingClientRect();
    return {
      x: (rect.left - box.left) / scale + (stop.dx ?? rect.width / scale / 2),
      y: (rect.top - box.top) / scale + (stop.dy ?? rect.height / scale / 2),
    };
  };
  const at = (p: number) => {
    let index = 0;
    while (index < stops.length - 2 && p > stops[index + 1]!.at) index += 1;
    const from = stops[index]!;
    const to = stops[index + 1]!;
    const a = read(from);
    const b = read(to);
    if (!a || !b) return { x: 0, y: 0 };
    const t = smoothstep(clamp((p - from.at) / (to.at - from.at)));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  return { x: useTransform(progress, (p) => at(p).x), y: useTransform(progress, (p) => at(p).y) };
}

function Cursor({ x, y, opacity, label, tone }: { x: MotionValue<number>; y: MotionValue<number>; opacity: MotionValue<number>; label: string; tone: 'assist' | 'you' }) {
  return (
    <motion.div style={{ x, y, opacity }} className={cn('pointer-events-none absolute left-0 top-0 z-30', tone === 'assist' ? 'text-assist' : 'text-primary')}>
      <svg width="18" height="22" viewBox="0 0 18 22" aria-hidden className="drop-shadow-md">
        <path d="M1 1 1 17 5.2 13.2 8.2 20 10.9 18.8 7.9 12.2 13.5 12.2Z" fill="currentColor" stroke="var(--background)" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
      <span
        className={cn(
          'absolute left-4 top-4 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold',
          tone === 'assist' ? 'fill-assist' : 'bg-primary text-primary-foreground',
        )}
      >
        {label}
      </span>
    </motion.div>
  );
}

function AssistantAvatar() {
  return (
    <span className="fill-assist grid size-7 shrink-0 place-items-center rounded-lg">
      <Sparkles className="size-4" aria-hidden />
    </span>
  );
}

/* ---- the chat ------------------------------------------------------------------------------ */

function Recommendation({ progress, at, task }: { progress: Progress; at: Span; task: StageTask }) {
  return (
    <Appear progress={progress} at={at} className="rounded-lg border bg-card px-3 py-2">
      <p className="text-[13px] font-semibold leading-snug">{task.title}</p>
      <p className="text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Why:</span> {task.note?.why}
      </p>
    </Appear>
  );
}

function SuggestionRow({ progress, at, added, suggestion }: { progress: Progress; at: Span; added: Span; suggestion: DemoSuggestion }) {
  return (
    <Appear progress={progress} at={at}>
      <Swap
        progress={progress}
        at={added}
        before={
          <div className="grid gap-2 rounded-lg border border-dashed bg-muted/40 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-[13px] font-semibold leading-snug">{suggestion.title}</p>
              <div className="flex shrink-0 items-center gap-1.5">
                <PriorityBadge priority={suggestion.priority} />
                <DueChip dueDate={dueDate(suggestion.dueIn)} status="TODO" />
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              <span className={cn(buttonVariants({ size: 'sm' }), 'h-7 px-2.5 text-xs')}>Add to project</span>
              <span className={cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'h-7 px-2.5 text-xs')}>Review first</span>
            </div>
          </div>
        }
        after={
          <div className="grid h-full content-center gap-0.5 rounded-lg border bg-card px-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold leading-snug">
              <Check className="size-4 shrink-0 text-status-active" aria-hidden />
              <span className="min-w-0 truncate">{suggestion.title}</span>
            </p>
            <p className="pl-6 text-xs text-muted-foreground">Added to {STAGE_PROJECT}</p>
          </div>
        }
      />
    </Appear>
  );
}

function Chat({ progress, anchor }: { progress: Progress; anchor: (key: string) => (el: HTMLElement | null) => void }) {
  const [notes, redirect, staging] = ['notes', 'redirect', 'staging'].map((id) => STAGE_TASKS.find((task) => task.id === id)!) as [StageTask, StageTask, StageTask];
  const typed = useTransform(progress, (p) => {
    if (p >= T.send[0]) return '';
    const share = clamp((p - T.type[0]) / (T.type[1] - T.type[0]));
    return QUESTION.slice(0, Math.round(share * QUESTION.length));
  });
  const placeholder = useTransform(progress, (p) => (p < T.type[0] || p >= T.send[0] ? 1 : 0));
  const hint = useScrollMap(progress, T.send, [1, 0]);
  const addAll = useScrollMap(progress, [T.gaps[0], T.gaps[1], T.added[1][1] - 0.02, T.added[1][1]], [0, 1, 1, 0]);
  const press = useScrollMap(progress, [T.press[0], (T.press[0] + T.press[1]) / 2, T.press[1]], [1, 0.93, 1]);

  return (
    <div className="relative flex min-h-0 flex-col gap-2.5 p-4">
      <motion.p style={{ opacity: hint }} className="absolute inset-x-4 top-4 text-[13px] leading-relaxed text-muted-foreground">
        Ask about your projects and tasks. The assistant reads your real data and suggests what to do next.
      </motion.p>

      <Appear progress={progress} at={T.send} className="max-w-[90%] self-end rounded-xl bg-secondary px-3 py-2 text-[13px]">
        {QUESTION}
      </Appear>

      <Appear progress={progress} at={T.intro} className="flex items-start gap-2.5">
        <AssistantAvatar />
        <p className="pt-1 text-[13px] leading-snug">Here are the 3 tasks I would look at first.</p>
      </Appear>

      <div className="grid gap-1.5 pl-[38px]">
        <Recommendation progress={progress} at={T.rec[0]} task={notes} />
        <Recommendation progress={progress} at={T.rec[1]} task={redirect} />
        <Recommendation progress={progress} at={T.rec[2]} task={staging} />
      </div>

      <div className="flex h-7 items-center justify-between gap-2 pl-[38px]">
        <Appear progress={progress} at={T.gaps}>
          <p className="text-[13px] leading-snug">Two new tasks would fill gaps.</p>
        </Appear>
        <motion.span ref={anchor('add-all')} style={{ opacity: addAll, scale: press }} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'h-7 shrink-0 px-2.5 text-xs')}>
          Add all 2
        </motion.span>
      </div>

      <div className="grid gap-1.5 pl-[38px]">
        <SuggestionRow progress={progress} at={T.sug[0]} added={T.added[0]} suggestion={DEMO_SUGGESTIONS[0]} />
        <SuggestionRow progress={progress} at={T.sug[1]} added={T.added[1]} suggestion={DEMO_SUGGESTIONS[1]} />
      </div>

      <div ref={anchor('composer')} className="mt-auto flex items-center gap-2 rounded-xl border bg-card py-2 pl-3 pr-2">
        <div className="grid min-w-0 flex-1 text-[13px]">
          <motion.span className="[grid-area:1/1] truncate">{typed}</motion.span>
          <motion.span style={{ opacity: placeholder }} className="[grid-area:1/1] truncate text-subtle">
            Ask about {STAGE_PROJECT}…
          </motion.span>
        </div>
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <ArrowUp className="size-4" aria-hidden />
        </span>
      </div>
    </div>
  );
}

/* ---- the board ----------------------------------------------------------------------------- */

function CardBody({ title, status, priority, dueIn }: { title: string; status: TaskStatus; priority: TaskPriority; dueIn: number | null }) {
  return (
    <>
      <div className="flex items-start gap-2">
        <TaskStatusGlyph status={status} className={cn('mt-px size-4 shrink-0', TASK_STATUS_TEXT[status])} />
        <p className="text-[13px] font-medium leading-snug">{title}</p>
      </div>
      <div className="flex min-h-6 items-center gap-1.5 pl-6">
        <PriorityBadge priority={priority} />
        <DueChip dueDate={dueDate(dueIn)} status={status} />
      </div>
    </>
  );
}

function BoardCard({ task, progress, anchor }: { task: StageTask; progress: Progress; anchor: (key: string) => (el: HTMLElement | null) => void }) {
  const rank = task.note?.rank;
  const mark = useScrollRamp(progress, T.rec[(rank ?? 1) - 1]!);
  return (
    <li ref={anchor(`card-${task.id}`)} className="relative grid gap-2 rounded-lg border bg-card p-2.5">
      <CardBody title={task.title} status={task.status} priority={task.priority} dueIn={task.dueIn} />
      {rank !== undefined && (
        <>
          <motion.span aria-hidden style={{ opacity: mark }} className="pointer-events-none absolute -inset-px rounded-lg ring-2 ring-assist" />
          <motion.span aria-hidden style={{ opacity: mark }} className="fill-assist absolute -right-2 -top-2 grid size-6 place-items-center rounded-full text-xs font-bold tabular">
            {rank}
          </motion.span>
        </>
      )}
    </li>
  );
}

function GhostCard({ suggestion, progress, at, added, anchorKey, anchor }: {
  suggestion: DemoSuggestion;
  progress: Progress;
  at: Span;
  added: Span;
  anchorKey: string;
  anchor: (key: string) => (el: HTMLElement | null) => void;
}) {
  const t = useScrollRamp(progress, at);
  const scale = useTransform(t, [0, 1], [0.94, 1]);
  const y = useTransform(t, [0, 1], [-14, 0]);
  return (
    <motion.li ref={anchor(anchorKey)} style={{ opacity: t, scale, y }} className="grid">
      <Swap
        progress={progress}
        at={added}
        before={
          <div className="relative grid gap-2 rounded-lg border border-dashed border-foreground/50 bg-muted/40 p-2.5">
            <CardBody title={suggestion.title} status="TODO" priority={suggestion.priority} dueIn={suggestion.dueIn} />
            <span className="fill-assist absolute -top-2 right-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold">
              <Sparkles className="size-3" aria-hidden />
              Suggested
            </span>
          </div>
        }
        after={
          <div className="grid gap-2 rounded-lg border bg-card p-2.5">
            <CardBody title={suggestion.title} status="TODO" priority={suggestion.priority} dueIn={suggestion.dueIn} />
          </div>
        }
      />
    </motion.li>
  );
}

function Board({ progress, anchor }: { progress: Progress; anchor: (key: string) => (el: HTMLElement | null) => void }) {
  const byId = (id: string) => STAGE_TASKS.find((task) => task.id === id)!;
  const column = (status: TaskStatus, children: ReactNode, count: ReactNode) => (
    <section className="content-start rounded-xl bg-muted/60 p-2">
      <header className="flex items-center gap-2 px-1.5 pb-2 pt-1">
        <TaskStatusGlyph status={status} className={TASK_STATUS_TEXT[status]} />
        <h3 className="font-display text-sm font-semibold">{TASK_STATUS_META[status].label}</h3>
        <span className="tabular rounded-md bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">{count}</span>
      </header>
      <ul className="grid gap-2" role="list">
        {children}
      </ul>
    </section>
  );
  const todoCount = useTransform(progress, (p) => 2 + (p >= T.added[0][1] ? 1 : 0) + (p >= T.added[1][1] ? 1 : 0));
  return (
    <div ref={anchor('board')} className="relative border-l bg-muted/30 p-4">
      <div className="flex items-center gap-3 pb-3">
        <p className="font-display font-semibold">{STAGE_PROJECT}</p>
        <ProjectStatusBadge status="ACTIVE" />
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        {column(
          'TODO',
          <>
            <BoardCard task={byId('emails')} progress={progress} anchor={anchor} />
            <BoardCard task={byId('notes')} progress={progress} anchor={anchor} />
            <GhostCard suggestion={DEMO_SUGGESTIONS[0]} progress={progress} at={T.sug[0]} added={T.added[0]} anchorKey="ghost-1" anchor={anchor} />
            <GhostCard suggestion={DEMO_SUGGESTIONS[1]} progress={progress} at={T.sug[1]} added={T.added[1]} anchorKey="ghost-2" anchor={anchor} />
          </>,
          <motion.span>{todoCount}</motion.span>,
        )}
        {column(
          'IN_PROGRESS',
          <>
            <BoardCard task={byId('redirect')} progress={progress} anchor={anchor} />
            <BoardCard task={byId('staging')} progress={progress} anchor={anchor} />
          </>,
          '2',
        )}
      </div>
    </div>
  );
}

/**
 * The demo's picture: a chat on the left, the project board on the right, and two named cursors. The scroll position drives
 * all of it, so scrolling back rewinds it. At `progress` 1 it is the finished state, which is also what people who cannot or
 * do not want the animation see.
 */
export function DemoCanvas({ progress, layout }: { progress: Progress; layout: 'full' | 'chat' }) {
  const canvas = useRef<HTMLDivElement>(null);
  const { anchors, anchor } = useAnchors();
  const full = layout === 'full';

  const assistantPath = useCursorPath(progress, canvas, anchors, [
    { at: T.assistant.in[0], anchor: 'board', dx: 60, dy: 30 },
    { at: 0.34, anchor: 'card-notes' },
    { at: 0.39, anchor: 'card-redirect' },
    { at: 0.44, anchor: 'card-staging' },
    { at: 0.56, anchor: 'ghost-1', dx: 70 },
    { at: 0.6, anchor: 'ghost-2', dx: 70 },
    { at: T.assistant.out[1], anchor: 'board', dx: 250, dy: 24 },
  ]);
  const assistantOpacity = useScrollMap(progress, [T.assistant.in[0], T.assistant.in[1], T.assistant.out[0], T.assistant.out[1]], [0, 1, 1, 0]);
  const youPath = useCursorPath(progress, canvas, anchors, [
    { at: T.you.in[0], anchor: 'composer', dx: 300 },
    { at: 0.74, anchor: 'add-all' },
    { at: 0.8, anchor: 'add-all' },
    { at: T.you.out[1], anchor: 'board', dx: 380, dy: 420 },
  ]);
  const youOpacity = useScrollMap(progress, [T.you.in[0], T.you.in[1], T.you.out[0], T.you.out[1]], [0, 1, 1, 0]);

  return (
    <div
      ref={canvas}
      className={cn('dark relative grid overflow-hidden rounded-2xl border bg-background text-foreground', full ? 'grid-cols-[400px_minmax(0,1fr)]' : 'grid-cols-1')}
      style={{ width: full ? CANVAS.width : CANVAS.chatWidth, height: CANVAS.height }}
    >
      <Chat progress={progress} anchor={anchor} />
      {full && <Board progress={progress} anchor={anchor} />}
      {full && (
        <>
          <Cursor x={assistantPath.x} y={assistantPath.y} opacity={assistantOpacity} label="Assistant" tone="assist" />
          <Cursor x={youPath.x} y={youPath.y} opacity={youOpacity} label="You" tone="you" />
        </>
      )}
      {/* The chat-only layout has no room for this: it would sit on the message box, and each card already says it was added. */}
      {full && (
        <Appear progress={progress} at={T.toast} rise={10} className="absolute bottom-4 right-4 z-20">
          <p className="flex items-center gap-2 rounded-lg bg-popover px-3 py-2 text-[13px] font-medium shadow-pop">
            <Check className="size-4 text-status-active" aria-hidden /> 2 tasks added to {STAGE_PROJECT}
          </p>
        </Appear>
      )}
    </div>
  );
}
