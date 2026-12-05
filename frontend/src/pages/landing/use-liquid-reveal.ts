import { useEffect, useRef } from 'react';

/**
 * The hero's "lens": a second copy of the sample board that only shows through a soft, trailing blob that follows the
 * cursor (or a finger). The blob is a stack of radial-gradient circles used as a CSS mask on the lens layer, each circle
 * a little behind and a little smaller than the one before it, which reads as liquid without WebGL.
 *
 * The same lens can be pinned open with a button, which is also what keyboard users and people who ask for less motion
 * get instead of the cursor effect. Everything here writes straight to the element's style from requestAnimationFrame,
 * so moving the pointer never re-renders React.
 */

/** A mask that hides everything. */
const HIDDEN = 'linear-gradient(transparent, transparent)';

const TRAIL = 18;
/** Radius of the lens head, in px. */
const HEAD_RADIUS = 116;
/** How long the lens stays open after the pointer stops moving. */
const IDLE_MS = 1100;
/** How long the pinned lens takes to spread across the whole board. */
const COVER_MS = 800;
/** The scripted hint that plays once when the board first scrolls into view. */
const GHOST_MS = 3200;
const GHOST_PATH: readonly (readonly [number, number])[] = [
  [0.1, 0.52],
  [0.22, 0.8],
  [0.4, 0.5],
  [0.56, 0.82],
  [0.76, 0.42],
  [0.9, 0.72],
];

interface Point {
  x: number;
  y: number;
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const smoothstep = (t: number) => t * t * (3 - 2 * t);

function circle(x: number, y: number, radius: number) {
  const edge = Math.max(0, radius - 5);
  return `radial-gradient(circle ${radius.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px, #000 ${edge.toFixed(1)}px, transparent ${radius.toFixed(1)}px)`;
}

function setMask(el: HTMLElement, value: string) {
  el.style.maskImage = value;
  el.style.webkitMaskImage = value;
}

class Lens {
  private readonly points: Point[] = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0 }));
  private readonly target: Point = { x: 0, y: 0 };
  private readonly coverFrom: Point = { x: 0, y: 0 };
  private scale = 0;
  private cover = 0;
  private coverGoal = 0;
  private inside = false;
  private lastMove = 0;
  private ghostStart: number | null = null;
  private ghostPlayed = false;
  private frame = 0;
  private previous = 0;
  private observer: IntersectionObserver | null = null;

  constructor(
    private readonly stage: HTMLElement,
    private readonly lens: HTMLElement,
    private readonly animated: boolean,
  ) {
    setMask(lens, HIDDEN);
    if (!animated) return;
    stage.addEventListener('pointerenter', this.onEnter);
    stage.addEventListener('pointermove', this.onMove);
    stage.addEventListener('pointerleave', this.onLeave);
    stage.addEventListener('pointerup', this.onLift);
    stage.addEventListener('pointercancel', this.onLift);
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !this.ghostPlayed) {
          this.ghostPlayed = true;
          this.playGhost();
        }
      },
      { threshold: 0.6 },
    );
    this.observer.observe(stage);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.stage.removeEventListener('pointerenter', this.onEnter);
    this.stage.removeEventListener('pointermove', this.onMove);
    this.stage.removeEventListener('pointerleave', this.onLeave);
    this.stage.removeEventListener('pointerup', this.onLift);
    this.stage.removeEventListener('pointercancel', this.onLift);
  }

  /** Opens the lens across the whole board (or closes it again). */
  setPinned(on: boolean) {
    if (!this.animated) {
      setMask(this.lens, on ? 'none' : HIDDEN);
      return;
    }
    const rect = this.stage.getBoundingClientRect();
    // Spread out from where the pointer last was, or from the middle of the board.
    const hasPointer = this.lastMove > 0;
    this.coverFrom.x = hasPointer ? this.target.x : rect.width / 2;
    this.coverFrom.y = hasPointer ? this.target.y : rect.height / 2;
    this.coverGoal = on ? 1 : 0;
    this.ghostStart = null;
    this.start();
  }

  private local(event: PointerEvent): Point {
    const rect = this.stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private follow(point: Point) {
    // After a pause the trail would otherwise streak in from wherever the pointer left.
    if (this.scale < 0.03) for (const p of this.points) Object.assign(p, point);
    Object.assign(this.target, point);
    this.lastMove = performance.now();
    this.inside = true;
  }

  private readonly onEnter = (event: PointerEvent) => {
    this.ghostStart = null;
    this.follow(this.local(event));
    this.start();
  };

  private readonly onMove = (event: PointerEvent) => {
    // Touch only moves the lens while a finger is down; the page keeps scrolling vertically (touch-action: pan-y).
    this.ghostStart = null;
    this.follow(this.local(event));
    this.start();
  };

  private readonly onLeave = () => {
    this.inside = false;
    this.start();
  };

  private readonly onLift = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') this.onLeave();
  };

  private playGhost() {
    this.ghostStart = performance.now();
    this.start();
  }

  private ghostPoint(now: number): Point | null {
    if (this.ghostStart === null) return null;
    // The frame's timestamp can be a hair older than the moment the script started, so never let it go negative.
    const t = Math.max(0, (now - this.ghostStart) / GHOST_MS);
    if (t >= 1) {
      this.ghostStart = null;
      this.inside = false;
      return null;
    }
    const rect = this.stage.getBoundingClientRect();
    const span = t * (GHOST_PATH.length - 1);
    const index = Math.min(GHOST_PATH.length - 2, Math.floor(span));
    const local = smoothstep(span - index);
    const from = GHOST_PATH[index]!;
    const to = GHOST_PATH[index + 1]!;
    return { x: (from[0] + (to[0] - from[0]) * local) * rect.width, y: (from[1] + (to[1] - from[1]) * local) * rect.height };
  }

  private start() {
    if (this.frame === 0) {
      this.previous = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    const dt = Math.min(64, now - this.previous);
    this.previous = now;

    const ghost = this.ghostPoint(now);
    if (ghost) {
      this.follow(ghost);
      this.lastMove = now;
    }

    const open = this.inside && now - this.lastMove < IDLE_MS;
    this.scale += ((open ? 1 : 0) - this.scale) * 0.14;
    if (!open && this.scale < 0.01) this.scale = 0;

    const coverStep = dt / COVER_MS;
    if (this.cover < this.coverGoal) this.cover = Math.min(this.coverGoal, this.cover + coverStep);
    else if (this.cover > this.coverGoal) this.cover = Math.max(this.coverGoal, this.cover - coverStep);

    const head = this.points[0]!;
    head.x += (this.target.x - head.x) * 0.4;
    head.y += (this.target.y - head.y) * 0.4;
    // While the lens closes, the trail pulls tight into the head so it drains away instead of breaking into beads.
    const pull = open ? 0.34 : 0.6;
    for (let i = 1; i < TRAIL; i++) {
      const p = this.points[i]!;
      const ahead = this.points[i - 1]!;
      p.x += (ahead.x - p.x) * pull;
      p.y += (ahead.y - p.y) * pull;
    }

    this.paint();

    const covering = this.cover !== this.coverGoal;
    if (open || this.scale > 0 || covering || this.ghostStart !== null) this.frame = requestAnimationFrame(this.tick);
  };

  private paint() {
    if (this.cover >= 1) {
      setMask(this.lens, 'none');
      return;
    }
    const layers: string[] = [];
    if (this.cover > 0) {
      const rect = this.stage.getBoundingClientRect();
      const reach = Math.hypot(Math.max(this.coverFrom.x, rect.width - this.coverFrom.x), Math.max(this.coverFrom.y, rect.height - this.coverFrom.y));
      layers.push(circle(this.coverFrom.x, this.coverFrom.y, reach * easeOutCubic(this.cover) + 1));
    }
    if (this.scale > 0) {
      for (let i = 0; i < TRAIL; i++) {
        const falloff = 1 - (i / TRAIL) ** 1.15 * 0.6;
        const radius = HEAD_RADIUS * this.scale * falloff;
        if (radius > 1) layers.push(circle(this.points[i]!.x, this.points[i]!.y, radius));
      }
    }
    setMask(this.lens, layers.length > 0 ? layers.join(',') : HIDDEN);
  }
}

interface LiquidRevealOptions {
  /** Open the lens across the whole board. */
  pinned: boolean;
  /** False when the visitor asked for less motion: the cursor effect is off and only the pinned state remains. */
  animated: boolean;
}

export function useLiquidReveal({ pinned, animated }: LiquidRevealOptions) {
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const lens = useRef<Lens | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const layer = lensRef.current;
    if (!stage || !layer) return;
    const instance = new Lens(stage, layer, animated);
    lens.current = instance;
    return () => {
      instance.destroy();
      lens.current = null;
    };
  }, [animated]);

  useEffect(() => {
    lens.current?.setPinned(pinned);
  }, [pinned, animated]);

  return { stageRef, lensRef };
}
