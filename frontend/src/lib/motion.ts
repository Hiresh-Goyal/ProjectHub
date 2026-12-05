import type { Transition, Variants } from 'motion/react';

/** Shared easing and variants so every screen moves the same way. Reduced motion is handled globally. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** A little softer than `EASE_OUT`: fast start, long calm landing. Used for numbers, rings and big reveals. */
export const EASE_OUT_QUINT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING: Transition = { type: 'spring', duration: 0.34, bounce: 0 };

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.03 } },
};

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.38, ease: EASE_OUT } },
};

export const fadeUp = (delay = 0): { initial: object; animate: object; transition: Transition } => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: EASE_OUT, delay },
});

/**
 * Enter and exit for floating panels (dialogs, the command palette). Movement is dropped for people
 * who ask the OS for less of it, leaving a plain fade.
 */
export function popMotion(reduce: boolean) {
  return reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : {
        initial: { opacity: 0, scale: 0.97, y: 8 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.98, y: 4 },
        transition: { type: 'spring', duration: 0.34, bounce: 0 } satisfies Transition,
      };
}
