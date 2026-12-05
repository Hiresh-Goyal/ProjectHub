import { useCallback, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, type MotionValue } from 'motion/react';
import { useIsDesktop, useIsMobile } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { useScrollMap } from '../scroll-map';
import { CANVAS, DemoCanvas } from './demo-canvas';
import { DEMO_STEPS, T } from './demo-timeline';

/** Scroll length of the pinned stage, in viewport heights. */
const SECTION_HEIGHT = 380;

/** Shrinks (or grows) the fixed-size demo to the width of its column, keeping its proportions. */
function Scaled({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const [scale, setScale] = useState<number | null>(null);
  // A ref callback with cleanup: measure once on mount, then follow the column as it changes size.
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      const observer = new ResizeObserver(([entry]) => {
        if (entry) setScale(Math.min(1.2, entry.contentRect.width / width));
      });
      observer.observe(el);
      return () => observer.disconnect();
    },
    [width],
  );
  return (
    <div ref={attach} className="w-full min-w-0" style={{ height: height * (scale ?? 1), visibility: scale === null ? 'hidden' : 'visible' }}>
      <div style={{ width, height, transform: `scale(${scale ?? 1})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  );
}

function StepBadge({ index, on }: { index: number; on: MotionValue<number> | null }) {
  return (
    <span className="relative grid size-8 shrink-0 place-items-center rounded-full border text-sm font-bold tabular">
      {index + 1}
      {on ? (
        <motion.span aria-hidden style={{ opacity: on }} className="fill-assist absolute -inset-px grid place-items-center rounded-full">
          {index + 1}
        </motion.span>
      ) : (
        <span aria-hidden className="fill-assist absolute -inset-px grid place-items-center rounded-full">
          {index + 1}
        </span>
      )}
    </span>
  );
}

function Step({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const [first, second] = T.steps;
  const ramp = 0.03;
  const emphasis = useScrollMap(
    progress,
    index === 0 ? [0, first - ramp, first] : index === 1 ? [first - ramp, first, second - ramp, second] : [second - ramp, second, 1],
    index === 0 ? [1, 1, 0] : index === 1 ? [0, 1, 1, 0] : [0, 1, 1],
  );
  // The step that is playing gets the stronger text colours. The others change colour instead of fading out, because
  // see-through text is too faint to read: every colour here is one the contrast check covers.
  const [active, setActive] = useState(() => emphasis.get() > 0.5);
  useMotionValueEvent(emphasis, 'change', (value) => setActive(value > 0.5));
  const step = DEMO_STEPS[index]!;
  return (
    <li className="flex gap-4">
      <StepBadge index={index} on={emphasis} />
      <div>
        <h3 className={cn('font-display text-xl font-semibold transition-colors duration-300', active ? 'text-foreground' : 'text-subtle')}>{step.title}</h3>
        <p className={cn('mt-1 text-sm leading-relaxed transition-colors duration-300', active ? 'text-muted-foreground' : 'text-subtle')}>{step.body}</p>
      </div>
    </li>
  );
}

function StillSteps() {
  return (
    <ol className="grid gap-6" role="list">
      {DEMO_STEPS.map((step, index) => (
        <li key={step.title} className="flex gap-4">
          <StepBadge index={index} on={null} />
          <div>
            <h3 className="font-display text-xl font-semibold">{step.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Copy({ steps }: { steps: ReactNode }) {
  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <h2 id="assistant-title" className="font-display text-4xl font-bold leading-[1.02] tracking-[-0.03em] sm:text-5xl">
          It suggests. You decide.
        </h2>
        <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
          Ask in your own words. The assistant answers from your live projects and tasks, and anything new it proposes waits for your yes.
        </p>
      </div>
      {steps}
    </div>
  );
}

function DemoFlight() {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  return (
    <section ref={section} id="assistant" aria-labelledby="assistant-title" style={{ height: `${SECTION_HEIGHT}dvh` }} className="relative scroll-mt-16">
      <div className="sticky top-16 flex h-[calc(100dvh-4rem)] items-center">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,22rem)_minmax(0,1fr)] items-center gap-12 px-6">
          <Copy
            steps={
              <ol className="grid gap-6" role="list">
                {DEMO_STEPS.map((step, index) => (
                  <Step key={step.title} index={index} progress={scrollYProgress} />
                ))}
              </ol>
            }
          />
          <div role="img" aria-label="An example: the assistant is asked what to work on next, recommends three tasks, suggests two new ones, and both are added to the board.">
            <Scaled width={CANVAS.width} height={CANVAS.height}>
              <DemoCanvas progress={scrollYProgress} layout="full" />
            </Scaled>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Phones and anyone who asks for less motion: the same words, and the demo as it looks when it is finished. */
function DemoStill() {
  const finished = useMotionValue(1);
  const phone = useIsMobile();
  const size = phone ? { width: CANVAS.chatWidth, layout: 'chat' as const } : { width: CANVAS.width, layout: 'full' as const };
  return (
    <section id="assistant" aria-labelledby="assistant-title" className="scroll-mt-16">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-center lg:py-28">
        <Copy steps={<StillSteps />} />
        <div role="img" aria-label="An example: the assistant recommends three tasks and suggests two new ones, and both have been added to the board.">
          <Scaled width={size.width} height={CANVAS.height}>
            <DemoCanvas progress={finished} layout={size.layout} />
          </Scaled>
        </div>
      </div>
    </section>
  );
}

export function AssistantDemo() {
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  return reduce || !desktop ? <DemoStill /> : <DemoFlight />;
}
