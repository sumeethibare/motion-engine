export type FrameTask = (timestamp: number) => boolean | void;

export function now(): number {
  if (
    typeof globalThis.performance !== "undefined" &&
    typeof globalThis.performance.now === "function"
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}

function hasRAF(): boolean {
  return (
    typeof globalThis.requestAnimationFrame === "function" &&
    typeof globalThis.cancelAnimationFrame === "function"
  );
}

/**
 * Single shared requestAnimationFrame loop.
 * Starts automatically when the first task is added and stops completely when idle.
 */
export class MotionScheduler {
  private readonly tasks = new Set<FrameTask>();
  private rafId: number | null = null;
  private readonly tickBound: (timestamp: number) => void;

  constructor() {
    this.tickBound = this.tick.bind(this);
  }

  add(task: FrameTask): void {
    this.tasks.add(task);
    this.ensureRunning();
  }

  remove(task: FrameTask): void {
    this.tasks.delete(task);
    if (this.tasks.size === 0) {
      this.stop();
    }
  }

  clear(): void {
    this.tasks.clear();
    this.stop();
  }

  isRunning(): boolean {
    return this.rafId !== null;
  }

  activeCount(): number {
    return this.tasks.size;
  }

  private ensureRunning(): void {
    if (this.rafId !== null || this.tasks.size === 0 || !hasRAF()) {
      return;
    }
    this.rafId = globalThis.requestAnimationFrame(this.tickBound);
  }

  private stop(): void {
    if (this.rafId !== null && hasRAF()) {
      globalThis.cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
  }

  private tick(timestamp: number): void {
    this.rafId = null;

    if (this.tasks.size === 0) {
      return;
    }

    const currentTime = Number.isFinite(timestamp) ? timestamp : now();
    const snapshot = Array.from(this.tasks);

    let firstError: unknown;
    let hasError = false;

    try {
      for (const task of snapshot) {
        if (!this.tasks.has(task)) {
          continue;
        }
        try {
          const keep = task(currentTime);
          if (keep === false) {
            this.tasks.delete(task);
          }
        } catch (err) {
          this.tasks.delete(task);
          if (!hasError) {
            hasError = true;
            firstError = err;
          }
        }
      }
    } finally {
      if (this.tasks.size > 0) {
        this.ensureRunning();
      }
    }

    if (hasError) {
      throw firstError;
    }
  }
}

export const scheduler = new MotionScheduler();
