import { util, type FabricObject, type StaticCanvas } from "fabric";
import type { ElementAnimation } from "@/lib/store/editorStore";

const ENTRY_DURATION_MS = 520;
const STAGGER_MS = 90;
const BREATHE_DURATION_MS = 2600;
const BREATHE_AMOUNT = 0.03;

/** The resting values an animation borrows and must hand back. */
interface RestingState {
  left: number;
  top: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
}

function readResting(obj: FabricObject): RestingState {
  return {
    left: obj.left,
    top: obj.top,
    scaleX: obj.scaleX,
    scaleY: obj.scaleY,
    opacity: obj.opacity,
  };
}

function readAnimation(obj: FabricObject): ElementAnimation {
  const value = (obj as FabricObject & { animation?: unknown }).animation;
  return typeof value === "string" ? (value as ElementAnimation) : "none";
}

/**
 * Plays every object's entry animation on a canvas built for playback
 * (present mode, not the editor). Objects are left at their resting values
 * when the returned stop() runs, so a cancelled slide never leaves an
 * object half-faded or offset.
 */
export function playEntryAnimations(canvas: StaticCanvas): () => void {
  const animated = canvas
    .getObjects()
    .map((obj) => ({ obj, kind: readAnimation(obj) }))
    .filter((entry) => entry.kind !== "none");

  if (animated.length === 0) return () => {};

  const running: { abort: () => void }[] = [];
  const resting = new Map<FabricObject, RestingState>();
  let stopped = false;

  // Objects start hidden so nothing flashes at its resting position in the
  // frame between this call and the first animation tick.
  for (const { obj } of animated) {
    resting.set(obj, readResting(obj));
    obj.set({ opacity: 0 });
  }
  canvas.renderAll();

  function animateValue(
    from: number,
    to: number,
    apply: (value: number) => void,
    options: { duration?: number; delay?: number; easing?: typeof util.ease.easeOutCubic } = {},
  ) {
    running.push(
      util.animate({
        startValue: from,
        endValue: to,
        duration: options.duration ?? ENTRY_DURATION_MS,
        delay: options.delay ?? 0,
        easing: options.easing ?? util.ease.easeOutCubic,
        onChange: (value: number) => {
          if (stopped) return;
          apply(value);
          canvas.renderAll();
        },
      }),
    );
  }

  animated.forEach(({ obj, kind }, order) => {
    const rest = resting.get(obj);
    if (!rest) return;
    const delay = order * STAGGER_MS;

    if (kind === "breathe") {
      // A continuous pulse rather than an entry move, so it shows at rest
      // first and then keeps going for as long as the slide is up.
      obj.set({ opacity: rest.opacity });
      let growing = true;
      const pulse = () => {
        if (stopped) return;
        const from = growing ? 1 : 1 + BREATHE_AMOUNT;
        const to = growing ? 1 + BREATHE_AMOUNT : 1;
        running.push(
          util.animate({
            startValue: from,
            endValue: to,
            duration: BREATHE_DURATION_MS,
            easing: util.ease.easeInOutSine,
            onChange: (value: number) => {
              if (stopped) return;
              obj.set({ scaleX: rest.scaleX * value, scaleY: rest.scaleY * value });
              obj.setCoords();
              canvas.renderAll();
            },
            onComplete: () => {
              growing = !growing;
              pulse();
            },
          }),
        );
      };
      pulse();
      return;
    }

    animateValue(0, rest.opacity, (value) => obj.set({ opacity: value }), { delay });

    if (kind === "rise") {
      animateValue(rest.top + 48, rest.top, (value) => {
        obj.set({ top: value });
        obj.setCoords();
      }, { delay });
    } else if (kind === "pan") {
      animateValue(rest.left - 72, rest.left, (value) => {
        obj.set({ left: value });
        obj.setCoords();
      }, { delay });
    } else if (kind === "pop") {
      animateValue(0.72, 1, (value) => {
        obj.set({ scaleX: rest.scaleX * value, scaleY: rest.scaleY * value });
        obj.setCoords();
      }, { delay, easing: util.ease.easeOutBack });
    }
  });

  return () => {
    if (stopped) return;
    stopped = true;
    for (const animation of running) animation.abort();
    for (const [obj, rest] of resting) {
      obj.set(rest);
      obj.setCoords();
    }
    canvas.renderAll();
  };
}

/** True when any object on the canvas has an entry animation set. */
export function hasAnimations(canvas: StaticCanvas): boolean {
  return canvas.getObjects().some((obj) => readAnimation(obj) !== "none");
}
