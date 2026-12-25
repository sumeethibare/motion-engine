export type TransformProperty =
  | "translateX"
  | "translateY"
  | "translateZ"
  | "scale"
  | "scaleX"
  | "scaleY"
  | "rotate";

export type DimensionProperty = "width" | "height";

export type MotionProperty = "opacity" | TransformProperty | DimensionProperty;

export type NumericValue = number | string;

export type KeyframePair<T extends NumericValue = NumericValue> = readonly [
  from: T,
  to: T,
];

export type KeyframeValue = NumericValue | KeyframePair;

export type MotionKeyframes = Partial<Record<MotionProperty, KeyframeValue>>;

export type EasingPreset = "linear" | "ease-in" | "ease-out" | "ease-in-out";

export type CubicBezierTuple = readonly [
  x1: number,
  y1: number,
  x2: number,
  y2: number,
];

export type EasingFunction = (t: number) => number;

export type EasingOption = EasingPreset | CubicBezierTuple | EasingFunction;

export type ReducedMotionPolicy = "respect" | "ignore" | "instant";

export type AnimationPlayState =
  | "idle"
  | "running"
  | "paused"
  | "finished"
  | "cancelled";

export type MotionTarget =
  | string
  | Element
  | NodeListOf<Element>
  | ArrayLike<Element>
  | Element[]
  | null
  | undefined;

export interface AnimateOptions {
  /** Animation duration in milliseconds. Defaults to 300. */
  duration?: number;
  /** Delay before the animation starts in milliseconds. Defaults to 0. */
  delay?: number;
  /** Easing preset name, cubic-bezier control points, or custom function. Defaults to "ease-out". */
  easing?: EasingOption;
  /** Called once when the animation begins applying frames (after any delay). */
  onStart?: () => void;
  /** Called on each animation frame with eased progress (0..1) and current numeric values. */
  onUpdate?: (
    progress: number,
    values: Partial<Record<MotionProperty, number>>,
  ) => void;
  /** Called when the animation finishes normally or via finish(). */
  onComplete?: () => void;
  /** Called when the animation is cancelled via cancel(). */
  onCancel?: () => void;
  /** Reduced-motion handling policy. Defaults to the global policy ("respect"). */
  reducedMotion?: ReducedMotionPolicy;
  /**
   * When false (default), the final keyframe inline styles persist after completion.
   * When true, original inline styles captured before the animation are restored on finish or cancel.
   */
  restoreStyles?: boolean;
}

export type AnimateInput = MotionKeyframes & AnimateOptions;

export interface AnimationHandle {
  /** Current lifecycle state of the animation. */
  readonly playState: AnimationPlayState;
  /**
   * Resolves when the animation completes, finishes, or is cancelled.
   * Cancellation resolves cleanly rather than rejecting to avoid unhandled promise rejections.
   */
  readonly finished: Promise<void>;
  /** Cancels the animation and stops scheduling frames for it. */
  cancel(): void;
  /** Pauses the animation at its current progress. */
  pause(): void;
  /** Resumes a paused animation. */
  resume(): void;
  /** Immediately jumps to the final keyframe and completes the animation. */
  finish(): void;
}

export interface AnimationStepConfig extends AnimateInput {
  target: MotionTarget;
}

export type SequenceStep = AnimationStepConfig | (() => AnimationHandle);

export interface ParsedNumericValue {
  value: number;
  unit: string;
}

export interface PropertyMeta {
  name: MotionProperty;
  defaultUnit: string;
  identity: number;
  kind: "style" | "transform" | "dimension";
}
