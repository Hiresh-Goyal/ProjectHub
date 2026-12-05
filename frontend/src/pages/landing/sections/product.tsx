import { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useIsDesktop } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { SCREENS, type Screen } from './screens';

/** How far you scroll for each screen, in viewport heights. */
const STEP_SCROLL = 80;
const LAST = SCREENS.length - 1;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/** Eases each step so the camera rests on a screen for a moment and moves quickly between two of them. */
function settle(value: number) {
  const base = Math.floor(value);
  const t = value - base;
  return base + t * t * t * (t * (t * 6 - 15) + 10);
}

/** A picture of the real app in whichever theme the page is in. Both are in the page; CSS shows one. */
function Shot({ screen, className }: { screen: Screen; className?: string }) {
  const common = { width: 1440, height: 900, decoding: 'async' as const, loading: 'lazy' as const, alt: screen.alt, draggable: false };
  return (
    <>
      <img src={`/landing/${screen.id}-light.webp`} {...common} className={cn('dark:hidden', className)} />
      <img src={`/landing/${screen.id}-dark.webp`} {...common} className={cn('hidden dark:block', className)} />
    </>
  );
}

/**
 * Where a frame sits when the camera is `d` screens away from it. Upcoming frames wait further back and to one side,
 * alternating left and right so the path slaloms; a frame the camera has passed rushes at the viewer, always up and to the
 * right so it never sweeps across the words on the left.
 */
function frameTransform(d: number, index: number) {
  const side = index % 2 === 0 ? 1 : -1;
  if (d >= 0) {
    return `translate(-50%, -50%) translate3d(${d * 110 * side}px, ${d * -36}px, ${d * -620}px) rotateY(${d * -11 * side}deg)`;
  }
  return `translate(-50%, -50%) translate3d(${-d * 150}px, ${d * 36}px, ${-d * 760}px) rotateY(${d * 8}deg)`;
}

/** The incoming frame is solid by the time it is half a step away; frames further back fade out behind it. */
const frameOpacity = (d: number) => (d >= 0 ? clamp(1 - Math.max(0, d - 0.45) * 0.9) : clamp(1 + d * 3.2));

function FlightFrame({ screen, index, focus }: { screen: Screen; index: number; focus: MotionValue<number> }) {
  const transform = useTransform(focus, (f) => frameTransform(index - f, index));
  const opacity = useTransform(focus, (f) => frameOpacity(index - f));
  return (
    <motion.div
      style={{ transform, opacity, zIndex: SCREENS.length - index }}
      className="pointer-events-none absolute left-1/2 top-1/2 w-[min(100%,62rem)] will-change-[transform,opacity]"
    >
      <Shot screen={screen} className="h-auto w-full rounded-xl align-top shadow-pop" />
    </motion.div>
  );
}

function FlightCopy({ screen, index, focus }: { screen: Screen; index: number; focus: MotionValue<number> }) {
  // Only one block can be showing at a time (each is gone half a step away), so the words never overlap.
  const opacity = useTransform(focus, (f) => clamp((0.5 - Math.abs(f - index)) * 3));
  const y = useTransform(focus, (f) => (index - f) * 44);
  return (
    <motion.div style={{ opacity, y }} className="[grid-area:1/1] self-center">
      <h2 className="font-display text-4xl font-bold leading-[1.02] tracking-[-0.03em] xl:text-[3.4rem]">{screen.title}</h2>
      <p className="mt-5 max-w-sm text-lg leading-relaxed text-field-muted">{screen.body}</p>
    </motion.div>
  );
}

/** The step buttons. Each has a bar that fills as you scroll through that screen. */
function Steps({ focus, active, onPick }: { focus: MotionValue<number>; active: number; onPick: (index: number) => void }) {
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-3" aria-label="Screens">
      {SCREENS.map((screen, index) => (
        <li key={screen.id}>
          <button
            type="button"
            onClick={() => onPick(index)}
            aria-current={active === index ? 'step' : undefined}
            className={cn(
              'group grid gap-2 rounded-sm text-left text-sm font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-field-foreground',
              active === index ? 'text-field-foreground' : 'text-field-muted hover:text-field-foreground',
            )}
          >
            {screen.label}
            <StepBar focus={focus} index={index} />
          </button>
        </li>
      ))}
    </ol>
  );
}

function StepBar({ focus, index }: { focus: MotionValue<number>; index: number }) {
  const fill = useTransform(focus, (f) => clamp(f - (index - 0.5)));
  return (
    <span aria-hidden className="block h-0.5 w-14 overflow-hidden rounded-full bg-field-foreground/25">
      <motion.span style={{ scaleX: fill }} className="block h-full origin-left bg-field-foreground" />
    </span>
  );
}

function ProductFlight() {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const focus = useTransform(scrollYProgress, (p) => settle(p * LAST));
  const [active, setActive] = useState(0);
  useMotionValueEvent(focus, 'change', (value) => setActive(Math.round(value)));

  function pick(index: number) {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const distance = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (index / LAST) * distance, behavior: 'smooth' });
  }

  return (
    <section
      ref={section}
      id="product"
      aria-label="Inside ProjectHub"
      style={{ height: `${LAST * STEP_SCROLL + 100}dvh` }}
      className="relative scroll-mt-16"
    >
      <div className="sticky top-16 h-[calc(100dvh-4rem)] p-3">
        <div className="relative grid h-full grid-cols-[minmax(0,20rem)_minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] overflow-clip rounded-[1.75rem] bg-field px-12 py-12 text-field-foreground xl:px-16">
          <div className="relative z-10 grid grid-rows-[minmax(0,1fr)_auto]">
            <div className="grid">
              {SCREENS.map((screen, index) => (
                <FlightCopy key={screen.id} screen={screen} index={index} focus={focus} />
              ))}
            </div>
            <Steps focus={focus} active={active} onPick={pick} />
          </div>
          <div className="relative min-w-0 [perspective-origin:40%_50%] [perspective:1500px]">
            {SCREENS.map((screen, index) => (
              <FlightFrame key={screen.id} screen={screen} index={index} focus={focus} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Phones, tablets and anyone who asks for less motion: the same four screens, one after another, with no pinning. */
function ProductStack() {
  return (
    <section id="product" aria-label="Inside ProjectHub" className="scroll-mt-16 p-3 sm:p-4">
      <div className="overflow-clip rounded-[1.75rem] bg-field px-5 py-14 text-field-foreground sm:px-10 sm:py-20">
        <div className="mx-auto grid max-w-3xl gap-20">
          {SCREENS.map((screen) => (
            <article key={screen.id} className="grid gap-6">
              <div>
                <h2 className="font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-4xl">{screen.title}</h2>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-field-muted">{screen.body}</p>
              </div>
              <Shot screen={screen} className="h-auto w-full rounded-xl align-top shadow-pop" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Product() {
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  return reduce || !desktop ? <ProductStack /> : <ProductFlight />;
}
