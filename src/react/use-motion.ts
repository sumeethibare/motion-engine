import { useCallback, useEffect, useRef } from "react";
import { animate } from "../core/animate";
import type { AnimateInput, AnimationHandle } from "../core/types";

export interface UseMotionOptions extends AnimateInput {
  /** When true, automatically starts the animation on mount in the browser. Defaults to false. */
  autoPlay?: boolean;
}

export interface UseMotionReturn<T extends HTMLElement> {
  ref: { current: T | null };
  play: (overrides?: AnimateInput) => AnimationHandle | null;
  cancel: () => void;
  pause: () => void;
  resume: () => void;
}

/**
 * Optional React hook wrapper around `motion-engine`.
 * - Does not start animations during SSR.
 * - Cleans up any active animation on unmount.
 * - Avoids React re-renders during frame-by-frame updates.
 */
export function useMotion<T extends HTMLElement = HTMLDivElement>(
  options: UseMotionOptions,
): UseMotionReturn<T> {
  const ref = useRef<T | null>(null);
  const optionsRef = useRef<UseMotionOptions>(options);
  const handleRef = useRef<AnimationHandle | null>(null);

  optionsRef.current = options;

  const cancel = useCallback(() => {
    handleRef.current?.cancel();
    handleRef.current = null;
  }, []);

  const pause = useCallback(() => {
    handleRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    handleRef.current?.resume();
  }, []);

  const play = useCallback((overrides?: AnimateInput): AnimationHandle | null => {
    const element = ref.current;
    if (!element) {
      return null;
    }
    handleRef.current?.cancel();
    const { autoPlay: _autoPlay, ...baseOptions } = optionsRef.current;
    const handle = animate(element, overrides ? { ...baseOptions, ...overrides } : baseOptions);
    handleRef.current = handle;
    return handle;
  }, []);

  useEffect(() => {
    if (optionsRef.current.autoPlay) {
      play();
    }
    return () => {
      handleRef.current?.cancel();
      handleRef.current = null;
    };
  }, [play]);

  return { ref, play, cancel, pause, resume };
}
