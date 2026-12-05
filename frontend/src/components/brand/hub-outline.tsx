import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { EASE_OUT_QUINT } from '@/lib/motion';
import { cn } from '@/lib/utils';

/** The hub in the middle, and the people, projects and tasks around it. Positions are in a 360 by 240 box. */
const HUB = { x: 180, y: 120 };
const SATELLITES = [
  { x: 52, y: 54, bend: -26 },
  { x: 156, y: 20, bend: 18 },
  { x: 294, y: 44, bend: -20 },
  { x: 330, y: 150, bend: 22 },
  { x: 236, y: 214, bend: -18 },
  { x: 98, y: 196, bend: 24 },
  { x: 24, y: 128, bend: -16 },
] as const;

/** A quadratic curve from the hub to a satellite, bowed sideways by `bend` so the lines don't read as spokes of a wheel. */
function curve(to: { x: number; y: number }, bend: number) {
  const mx = (HUB.x + to.x) / 2;
  const my = (HUB.y + to.y) / 2;
  const dx = to.x - HUB.x;
  const dy = to.y - HUB.y;
  const length = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / length) * bend;
  const cy = my + (dx / length) * bend;
  return `M${HUB.x} ${HUB.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x} ${to.y}`;
}

/**
 * A line drawing of the product's idea: one hub that everything connects to. The lines draw themselves
 * once when it scrolls into view. Purely decorative, so it is hidden from assistive tech.
 */
export function HubOutline({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const show = reduce || inView;

  return (
    <svg ref={ref} viewBox="0 0 360 240" fill="none" aria-hidden className={cn('w-full', className)}>
      {SATELLITES.map((node, index) => (
        <motion.path
          key={`line-${index}`}
          d={curve(node, node.bend)}
          strokeWidth="1.5"
          strokeLinecap="round"
          className="stroke-primary/55"
          initial={false}
          animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 }}
          transition={{ duration: reduce ? 0 : 1.1, delay: reduce ? 0 : 0.15 + index * 0.09, ease: EASE_OUT_QUINT }}
        />
      ))}
      {SATELLITES.map((node, index) => (
        <motion.circle
          key={`node-${index}`}
          cx={node.x}
          cy={node.y}
          r="6"
          strokeWidth="1.75"
          className="fill-card stroke-primary"
          initial={false}
          animate={{ scale: show ? 1 : 0, opacity: show ? 1 : 0 }}
          style={{ transformOrigin: `${node.x}px ${node.y}px` }}
          transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.7 + index * 0.09, ease: EASE_OUT_QUINT }}
        />
      ))}
      <motion.g
        initial={false}
        animate={{ scale: show ? 1 : 0.4, opacity: show ? 1 : 0 }}
        style={{ transformOrigin: `${HUB.x}px ${HUB.y}px` }}
        transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 0.05, ease: EASE_OUT_QUINT }}
      >
        <circle cx={HUB.x} cy={HUB.y} r="22" className="fill-primary/15 stroke-primary/40" strokeWidth="1.25" />
        <circle cx={HUB.x} cy={HUB.y} r="12" className="fill-assist" />
      </motion.g>
    </svg>
  );
}
