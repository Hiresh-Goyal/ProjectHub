import { useState } from 'react';
import { transform, useTransform, type MotionValue } from 'motion/react';

/**
 * Turns a scroll position (0 at the start of a section, 1 at its end) into another number, by way of a list of points.
 * Before the first point it holds the first value, after the last one it holds the last.
 *
 * It is written as a function on purpose. Motion hands `useTransform(scroll, [0.2, 0.4], [0, 1])` straight to the browser's
 * own scroll timeline, and when the range does not run from 0 all the way to 1 the browser fills the gaps with the value the
 * element started with. The result then drifts back towards where it began as the scroll goes on (a block that has faded
 * in fades out again). A function runs in the page and gives the same answer in every browser, so everything on the landing
 * page that follows the scroll goes through here rather than through `useTransform` with a range.
 */
export function useScrollMap(progress: MotionValue<number>, input: readonly number[], output: readonly number[]): MotionValue<number> {
  const [map] = useState(() => transform([...input], [...output]));
  return useTransform(progress, map);
}

/** 0 until `span[0]`, 1 from `span[1]`, and a straight line in between. */
export function useScrollRamp(progress: MotionValue<number>, span: readonly [number, number]): MotionValue<number> {
  return useScrollMap(progress, span, [0, 1]);
}
