import { shouldReduceMotion } from "../browser/reduced-motion";
import {
  claimProperty,
  readCurrentValue,
  releaseProperty,
  writeProperty,
} from "../browser/style-writer";
import { resolveEasing } from "./easing";
import {
  getPropertyMeta,
  interpolateNumber,
  isMotionProperty,
  parseNumericValue,
} from "./interpolate";
import { scheduler } from "./scheduler";
import type {
  AnimateInput,
  AnimationHandle,
  AnimationPlayState,
  KeyframeValue,
  MotionProperty,
  NumericValue,
} from "./types";

interface ResolvedTrack {
  prop: MotionProperty;
  from: number;
  to: number;
  unit: string;
}

interface TargetState {
  element: HTMLElement;
  wasConnected: boolean;
  tracks: Map<MotionProperty, ResolvedTrack>;
}

function isKeyframePair(value: KeyframeValue): value is readonly [NumericValue, NumericValue] {
  return Array.isArray(value);
}

function resolveTracksForElement(
  element: HTMLElement,
  entries: Array<[MotionProperty, KeyframeValue]>,
): Map<MotionProperty, ResolvedTrack> {
  const tracks = new Map<MotionProperty, ResolvedTrack>();

  for (const [prop, raw] of entries) {
    const meta = getPropertyMeta(prop);

    if (isKeyframePair(raw)) {
      const fromParsed = parseNumericValue(raw[0], meta.defaultUnit);
      const toParsed = parseNumericValue(raw[1], meta.defaultUnit);
      if (!fromParsed || !toParsed) continue;
      tracks.set(prop, {
        prop,
        from: fromParsed.value,
        to: toParsed.value,
        unit: toParsed.unit || fromParsed.unit || meta.defaultUnit,
      });
    } else {
      const toParsed = parseNumericValue(raw, meta.defaultUnit);
      if (!toParsed) continue;
      const fromValue = readCurrentValue(element, prop);
      tracks.set(prop, {
        prop,
        from: fromValue,
        to: toParsed.value,
        unit: toParsed.unit || meta.defaultUnit,
      });
    }
  }

  return tracks;
}

export function createImmediateHandle(
  state: "finished" | "cancelled" = "finished",
): AnimationHandle {
  const resolved = Promise.resolve();
  return {
    get playState(): AnimationPlayState {
      return state;
    },
    get finished(): Promise<void> {
      return resolved;
    },
    cancel(): void {},
    pause(): void {},
    resume(): void {},
    finish(): void {},
  };
}

export function createAnimation(
  targets: HTMLElement[],
  input: AnimateInput,
): AnimationHandle {
  const keyframeEntries: Array<[MotionProperty, KeyframeValue]> = [];
  for (const key of Object.keys(input)) {
    if (isMotionProperty(key)) {
      const value = input[key];
      if (value !== undefined) {
        keyframeEntries.push([key, value]);
      }
    }
  }

  if (targets.length === 0 || keyframeEntries.length === 0) {
    return createImmediateHandle("finished");
  }

  const rawDuration = input.duration;
  const duration =
    typeof rawDuration === "number" && Number.isFinite(rawDuration)
      ? Math.max(0, rawDuration)
      : 300;
  const rawDelay = input.delay;
  const delay =
    typeof rawDelay === "number" && Number.isFinite(rawDelay)
      ? Math.max(0, rawDelay)
      : 0;
  const easing = resolveEasing(input.easing);
  const restoreStyles = input.restoreStyles === true;
  const reducedMode = shouldReduceMotion(input.reducedMotion);
  const { onStart, onUpdate, onComplete, onCancel } = input;

  const ownerToken = {};
  const targetStates: TargetState[] = [];

  for (const element of targets) {
    const tracks = resolveTracksForElement(element, keyframeEntries);
    if (tracks.size === 0) continue;
    targetStates.push({
      element,
      wasConnected: element.isConnected === true,
      tracks,
    });
  }

  if (targetStates.length === 0) {
    return createImmediateHandle("finished");
  }

  let playState: AnimationPlayState = "idle";
  let started = false;
  let startTime: number | null = null;
  let elapsedOffset = 0;
  let lastElapsed = 0;
  let settled = false;

  let resolveFinished!: () => void;
  const finished = new Promise<void>((resolve) => {
    resolveFinished = resolve;
  });

  function isDetached(target: TargetState): boolean {
    return target.wasConnected && target.element.isConnected === false;
  }

  function releaseAll(restore: boolean): void {
    for (const target of targetStates) {
      for (const prop of target.tracks.keys()) {
        releaseProperty(target.element, prop, ownerToken, restore);
      }
      target.tracks.clear();
    }
  }

  function applyProgress(easedProgress: number): Partial<Record<MotionProperty, number>> {
    const snapshotValues: Partial<Record<MotionProperty, number>> = {};

    for (let i = targetStates.length - 1; i >= 0; i--) {
      const target = targetStates[i];
      if (!target) continue;

      if (isDetached(target)) {
        for (const prop of target.tracks.keys()) {
          releaseProperty(target.element, prop, ownerToken, false);
        }
        target.tracks.clear();
        targetStates.splice(i, 1);
        continue;
      }

      for (const track of target.tracks.values()) {
        const value = interpolateNumber(track.from, track.to, easedProgress);
        writeProperty(target.element, track.prop, value, track.unit, ownerToken);
        snapshotValues[track.prop] = value;
      }
    }

    return snapshotValues;
  }

  function hasRemainingTracks(): boolean {
    for (const target of targetStates) {
      if (target.tracks.size > 0) return true;
    }
    return false;
  }

  function completeInternal(applyEnd: boolean): void {
    if (settled) return;
    settled = true;
    scheduler.remove(tick);

    let firstError: unknown;
    let hasError = false;

    if (applyEnd) {
      if (!started) {
        started = true;
        try {
          onStart?.();
        } catch (err) {
          hasError = true;
          firstError = err;
        }
      }
      const values = applyProgress(1);
      try {
        onUpdate?.(1, values);
      } catch (err) {
        if (!hasError) {
          hasError = true;
          firstError = err;
        }
      }
    }

    releaseAll(restoreStyles);
    playState = "finished";
    try {
      onComplete?.();
    } catch (err) {
      if (!hasError) {
        hasError = true;
        firstError = err;
      }
    } finally {
      resolveFinished();
    }

    if (hasError) {
      throw firstError;
    }
  }

  function cancelInternal(): void {
    if (settled) return;
    settled = true;
    scheduler.remove(tick);
    releaseAll(restoreStyles);
    playState = "cancelled";
    try {
      onCancel?.();
    } finally {
      resolveFinished();
    }
  }

  function claimAll(): void {
    for (const target of targetStates) {
      const props = Array.from(target.tracks.keys());
      for (const prop of props) {
        claimProperty(target.element, prop, ownerToken, (displacedProp) => {
          target.tracks.delete(displacedProp);
          if (!hasRemainingTracks() && !settled) {
            settled = true;
            scheduler.remove(tick);
            playState = "cancelled";
            try {
              onCancel?.();
            } finally {
              resolveFinished();
            }
          }
        });
      }
    }
  }

  function tick(timestamp: number): boolean {
    if (settled || playState !== "running") {
      return false;
    }

    try {
      // Drop any targets that were detached from the DOM mid-animation.
      for (let i = targetStates.length - 1; i >= 0; i--) {
        const target = targetStates[i];
        if (!target) continue;
        if (isDetached(target)) {
          for (const prop of target.tracks.keys()) {
            releaseProperty(target.element, prop, ownerToken, false);
          }
          target.tracks.clear();
          targetStates.splice(i, 1);
        }
      }

      if (targetStates.length === 0 || !hasRemainingTracks()) {
        completeInternal(false);
        return false;
      }

      if (startTime === null) {
        startTime = timestamp;
      }

      const elapsed = elapsedOffset + Math.max(0, timestamp - startTime);
      lastElapsed = elapsed;

      if (elapsed < delay) {
        return true;
      }

      if (!started) {
        started = true;
        onStart?.();
        if (settled || playState !== "running") {
          return false;
        }
      }

      const activeElapsed = elapsed - delay;
      if (duration === 0 || activeElapsed >= duration) {
        completeInternal(true);
        return false;
      }

      const rawProgress = activeElapsed / duration;
      const easedProgress = easing(rawProgress);
      const values = applyProgress(easedProgress);
      onUpdate?.(easedProgress, values);

      if (settled || playState !== "running") {
        return false;
      }

      if (targetStates.length === 0 || !hasRemainingTracks()) {
        completeInternal(false);
        return false;
      }

      return true;
    } catch (err) {
      if (!settled) {
        settled = true;
        scheduler.remove(tick);
        releaseAll(restoreStyles);
        playState = "cancelled";
        resolveFinished();
      }
      throw err;
    }
  }

  claimAll();

  // If claiming immediately displaced everything (unlikely), settle cleanly.
  if (settled) {
    return {
      get playState(): AnimationPlayState {
        return playState;
      },
      get finished(): Promise<void> {
        return finished;
      },
      cancel: cancelInternal,
      pause(): void {},
      resume(): void {},
      finish(): void {},
    };
  }

  // Instant completion for reduced motion or zero-duration with no delay.
  if (reducedMode === "instant" || (duration === 0 && delay === 0)) {
    completeInternal(true);
  } else {
    playState = "running";
    scheduler.add(tick);
  }

  return {
    get playState(): AnimationPlayState {
      return playState;
    },
    get finished(): Promise<void> {
      return finished;
    },
    cancel(): void {
      cancelInternal();
    },
    pause(): void {
      if (settled || playState !== "running") return;
      elapsedOffset = lastElapsed;
      startTime = null;
      playState = "paused";
      scheduler.remove(tick);
    },
    resume(): void {
      if (settled || playState !== "paused") return;
      startTime = null;
      playState = "running";
      scheduler.add(tick);
    },
    finish(): void {
      if (settled) return;
      completeInternal(true);
    },
  };
}
