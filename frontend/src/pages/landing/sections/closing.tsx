import { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useMotionTemplate, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useIsDesktop } from '@/hooks/use-media-query';

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The words and the two ways in. Shared by the pinned panel and the plain one. */
function Message({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="grid max-w-6xl justify-items-center gap-6 text-center">
      <h2 id="cta-title" className="font-display text-4xl font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl xl:text-7xl">
        <span className="block">Start with a company.</span>
        <span className="block">Add your first project today.</span>
      </h2>
      <p className="max-w-xl text-lg text-field-muted">Create an account, set up your workspace, and invite the people you work with.</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button asChild size="lg" className="bg-field-foreground text-field hover:bg-field-foreground/90 focus-visible:outline-field-foreground">
          <Link to={signedIn ? '/app' : '/register'}>
            {signedIn ? 'Open your workspace' : 'Create your workspace'} <ArrowRight aria-hidden />
          </Link>
        </Button>
        {!signedIn && (
          <Button
            asChild
            size="lg"
            variant="ghost"
            className="border border-field-foreground/50 text-field-foreground hover:bg-field-foreground/15 hover:text-field-foreground focus-visible:outline-field-foreground"
          >
            <Link to="/login">I already have an account</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * The panel starts as a small rounded window in the middle of the page and opens out to the full width as you scroll, then
 * stays put for a moment so the words can be read. The window is a clip-path on a full-size panel, so nothing reflows.
 */
function PinnedPanel({ signedIn }: { signedIn: boolean }) {
  const section = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end end'] });
  const reveal = useTransform(scrollYProgress, (p) => easeOut(clamp((p - 0.1) / 0.55)));
  const edge = useTransform(reveal, (v) => (1 - v) * 18);
  const side = useTransform(reveal, (v) => (1 - v) * 26);
  const radius = useTransform(reveal, (v) => 28 + (1 - v) * 44);
  const clipPath = useMotionTemplate`inset(${edge}% ${side}% round ${radius}px)`;
  const opacity = useTransform(reveal, (v) => clamp((v - 0.35) / 0.55));
  const lift = useTransform(reveal, (v) => (1 - v) * 36);

  return (
    <section ref={section} aria-labelledby="cta-title" className="relative h-[135dvh]">
      <div className="sticky top-16 h-[calc(100dvh-4rem)] p-3">
        <motion.div style={{ clipPath }} className="grid h-full place-items-center overflow-hidden rounded-[1.75rem] bg-field px-8 text-field-foreground">
          <motion.div style={{ opacity, y: lift }}>
            <Message signedIn={signedIn} />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/** Phones and people who asked for less motion: the same panel, already open. */
function PlainPanel({ signedIn }: { signedIn: boolean }) {
  return (
    <section aria-labelledby="cta-title" className="p-3">
      <div className="grid place-items-center overflow-hidden rounded-[1.75rem] bg-field px-6 py-20 text-field-foreground sm:px-12 sm:py-28">
        <Message signedIn={signedIn} />
      </div>
    </section>
  );
}

export function Closing({ signedIn }: { signedIn: boolean }) {
  const reduce = useReducedMotion();
  const desktop = useIsDesktop();
  return reduce || !desktop ? <PlainPanel signedIn={signedIn} /> : <PinnedPanel signedIn={signedIn} />;
}
