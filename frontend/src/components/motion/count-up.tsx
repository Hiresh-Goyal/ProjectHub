import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { EASE_OUT_QUINT } from '@/lib/motion';

interface CountUpProps {
  value: number;
  /** How the number is written while it counts, for example as a percentage. Receives the in-between value. */
  format?: (value: number) => string;
  duration?: number;
  className?: string;
}

const whole = (value: number) => String(Math.round(value));

/**
 * A number that counts up from zero the first time it scrolls into view. With reduced motion it simply
 * shows the final value. When `value` changes later it glides to the new number instead of jumping.
 */
export function CountUp({ value, format = whole, duration = 0.9, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: '0px 0px -8% 0px' });
  const motionValue = useMotionValue(reduce ? value : 0);
  const text = useTransform(motionValue, format);

  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return;
    }
    if (!inView) return;
    const controls = animate(motionValue, value, { duration, ease: EASE_OUT_QUINT });
    return () => controls.stop();
  }, [value, inView, reduce, duration, motionValue]);

  return (
    <motion.span ref={ref} className={className}>
      {text}
    </motion.span>
  );
}
