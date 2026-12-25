export { animate } from "./core/animate";
export { sequence, parallel } from "./core/controls";
export { cubicBezier, resolveEasing, EASING_PRESETS } from "./core/easing";
export { interpolateNumber } from "./core/interpolate";
export { scheduler, MotionScheduler } from "./core/scheduler";
export {
  setReducedMotionPolicy,
  getReducedMotionPolicy,
  prefersReducedMotion,
} from "./browser/reduced-motion";

export type {
  AnimateInput,
  AnimateOptions,
  AnimationHandle,
  AnimationPlayState,
  AnimationStepConfig,
  CubicBezierTuple,
  DimensionProperty,
  EasingFunction,
  EasingOption,
  EasingPreset,
  KeyframePair,
  KeyframeValue,
  MotionKeyframes,
  MotionProperty,
  MotionTarget,
  NumericValue,
  ReducedMotionPolicy,
  SequenceStep,
  TransformProperty,
} from "./core/types";
