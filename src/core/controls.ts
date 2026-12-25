import { animate } from "./animate";
import { createImmediateHandle } from "./animation";
import type { AnimationHandle, AnimationPlayState, SequenceStep } from "./types";

function startStep(step: SequenceStep): AnimationHandle {
  if (typeof step === "function") {
    return step();
  }
  const { target, ...options } = step;
  return animate(target, options);
}

/**
 * Runs animation steps sequentially. Cancelling the returned handle cancels the
 * currently running step and prevents any subsequent steps from starting.
 */
export function sequence(steps: SequenceStep[]): AnimationHandle {
  if (steps.length === 0) {
    return createImmediateHandle("finished");
  }

  let playState: AnimationPlayState = "running";
  let currentIndex = 0;
  let currentHandle: AnimationHandle | null = null;
  let settled = false;
  let waitingForResume = false;

  let resolveFinished!: () => void;
  const finished = new Promise<void>((resolve) => {
    resolveFinished = resolve;
  });

  function settle(nextState: "finished" | "cancelled"): void {
    if (settled) return;
    settled = true;
    playState = nextState;
    resolveFinished();
  }

  function runNext(): void {
    if (settled || playState === "paused") {
      if (!settled && playState === "paused") {
        waitingForResume = true;
      }
      return;
    }

    if (currentIndex >= steps.length) {
      settle("finished");
      return;
    }

    const step = steps[currentIndex];
    currentIndex += 1;
    if (!step) {
      runNext();
      return;
    }

    const handle = startStep(step);
    currentHandle = handle;

    void handle.finished.then(() => {
      if (currentHandle === handle) {
        currentHandle = null;
      }
      if (settled) return;
      if (handle.playState === "cancelled") {
        settle("cancelled");
        return;
      }
      if (playState === "paused") {
        waitingForResume = true;
        return;
      }
      runNext();
    });
  }

  runNext();

  return {
    get playState(): AnimationPlayState {
      return playState;
    },
    get finished(): Promise<void> {
      return finished;
    },
    cancel(): void {
      if (settled) return;
      currentHandle?.cancel();
      currentHandle = null;
      settle("cancelled");
    },
    pause(): void {
      if (settled || playState !== "running") return;
      playState = "paused";
      currentHandle?.pause();
    },
    resume(): void {
      if (settled || playState !== "paused") return;
      playState = "running";
      if (currentHandle) {
        currentHandle.resume();
      } else if (waitingForResume) {
        waitingForResume = false;
        runNext();
      }
    },
    finish(): void {
      if (settled) return;
      // Mark finished first so async .then callbacks from stepped handles don't re-enter runNext.
      settle("finished");
      currentHandle?.finish();
      currentHandle = null;
      while (currentIndex < steps.length) {
        const step = steps[currentIndex];
        currentIndex += 1;
        if (!step) continue;
        const h = startStep(step);
        h.finish();
      }
    },
  };
}

/**
 * Runs animation steps concurrently. The returned handle resolves once all
 * steps finish, and controls apply to every step in the group.
 */
export function parallel(steps: SequenceStep[]): AnimationHandle {
  if (steps.length === 0) {
    return createImmediateHandle("finished");
  }

  const handles = steps.map((step) => startStep(step));
  let playState: AnimationPlayState = "running";
  let settled = false;

  const finished = Promise.all(handles.map((h) => h.finished)).then(() => {
    if (!settled) {
      settled = true;
      const anyActiveOrFinished = handles.some((h) => h.playState === "finished");
      const allCancelled = handles.every((h) => h.playState === "cancelled");
      playState = allCancelled && !anyActiveOrFinished ? "cancelled" : "finished";
    }
  });

  if (handles.every((h) => h.playState === "finished")) {
    playState = "finished";
    settled = true;
  } else if (handles.every((h) => h.playState === "cancelled")) {
    playState = "cancelled";
    settled = true;
  }

  return {
    get playState(): AnimationPlayState {
      return playState;
    },
    get finished(): Promise<void> {
      return finished;
    },
    cancel(): void {
      if (settled) return;
      settled = true;
      playState = "cancelled";
      for (const handle of handles) {
        handle.cancel();
      }
    },
    pause(): void {
      if (settled || playState !== "running") return;
      playState = "paused";
      for (const handle of handles) {
        handle.pause();
      }
    },
    resume(): void {
      if (settled || playState !== "paused") return;
      playState = "running";
      for (const handle of handles) {
        handle.resume();
      }
    },
    finish(): void {
      if (settled) return;
      settled = true;
      playState = "finished";
      for (const handle of handles) {
        handle.finish();
      }
    },
  };
}
