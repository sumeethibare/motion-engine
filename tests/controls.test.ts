import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parallel, sequence } from "../src/core/controls";
import { scheduler } from "../src/core/scheduler";
import { setReducedMotionPolicy } from "../src/browser/reduced-motion";

function createFakeClock() {
  let nextId = 1;
  let currentTime = 0;
  const pending = new Map<number, FrameRequestCallback>();

  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = nextId++;
    pending.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    pending.delete(id);
  });
  vi.spyOn(performance, "now").mockImplementation(() => currentTime);

  return {
    get pendingCount() {
      return pending.size;
    },
    step(ms: number) {
      currentTime += ms;
      const callbacks = Array.from(pending.values());
      pending.clear();
      for (const cb of callbacks) {
        cb(currentTime);
      }
    },
  };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe("sequence & parallel", () => {
  let clock: ReturnType<typeof createFakeClock>;

  beforeEach(() => {
    document.body.innerHTML = "";
    scheduler.clear();
    setReducedMotionPolicy("respect");
    clock = createFakeClock();
  });

  afterEach(() => {
    scheduler.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("runs sequence steps one after another including step delays", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    document.body.append(a, b);

    const order: string[] = [];

    const seq = sequence([
      {
        target: a,
        opacity: [0, 1],
        duration: 100,
        easing: "linear",
        onStart: () => order.push("a:start"),
        onComplete: () => order.push("a:end"),
      },
      {
        target: b,
        translateX: [0, 50],
        delay: 50,
        duration: 100,
        easing: "linear",
        onStart: () => order.push("b:start"),
        onComplete: () => order.push("b:end"),
      },
    ]);

    clock.step(0);
    expect(order).toEqual(["a:start"]);

    clock.step(100);
    await flushMicrotasks();
    expect(order).toEqual(["a:start", "a:end"]);

    // Step b waits for its 50ms delay
    clock.step(0);
    expect(order).toEqual(["a:start", "a:end"]);
    clock.step(50);
    expect(order).toEqual(["a:start", "a:end", "b:start"]);

    clock.step(100);
    await seq.finished;

    expect(order).toEqual(["a:start", "a:end", "b:start", "b:end"]);
    expect(seq.playState).toBe("finished");
    expect(a.style.opacity).toBe("1");
    expect(b.style.transform).toBe("translateX(50px)");
    expect(scheduler.isRunning()).toBe(false);
  });

  it("cancelling a sequence cancels the active step and prevents later steps", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    document.body.append(a, b);

    const bStarted = vi.fn();
    const seq = sequence([
      { target: a, opacity: [0, 1], duration: 200, easing: "linear" },
      { target: b, opacity: [0, 1], duration: 200, onStart: bStarted },
    ]);

    clock.step(0);
    clock.step(50);

    seq.cancel();
    await seq.finished;

    expect(seq.playState).toBe("cancelled");
    expect(bStarted).not.toHaveBeenCalled();
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("runs parallel steps concurrently and supports cancellation", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    document.body.append(a, b);

    const group = parallel([
      { target: a, opacity: [0, 1], duration: 100, easing: "linear" },
      { target: b, translateY: [0, 40], duration: 200, easing: "linear" },
    ]);

    clock.step(0);
    clock.step(100);
    expect(a.style.opacity).toBe("1");
    expect(b.style.transform).toBe("translateY(20px)");

    clock.step(100);
    await group.finished;
    expect(group.playState).toBe("finished");
    expect(b.style.transform).toBe("translateY(40px)");
    expect(scheduler.isRunning()).toBe(false);
  });

  it("cancels all parallel steps cleanly", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    document.body.append(a, b);

    const group = parallel([
      { target: a, opacity: [0, 1], duration: 200 },
      { target: b, translateX: [0, 100], duration: 200 },
    ]);

    clock.step(0);
    group.cancel();
    await group.finished;

    expect(group.playState).toBe("cancelled");
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("handles empty arrays for sequence() and parallel()", async () => {
    const seq = sequence([]);
    const grp = parallel([]);

    await Promise.all([seq.finished, grp.finished]);

    expect(seq.playState).toBe("finished");
    expect(grp.playState).toBe("finished");
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("cancels a sequence cleanly during a step's delay and prevents later steps", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    const c = document.createElement("div");
    document.body.append(a, b, c);

    const bStarted = vi.fn();
    const cStarted = vi.fn();

    const seq = sequence([
      { target: a, opacity: [0, 1], duration: 100, easing: "linear" },
      { target: b, opacity: [0, 1], delay: 200, duration: 100, onStart: bStarted },
      { target: c, opacity: [0, 1], duration: 100, onStart: cStarted },
    ]);

    clock.step(0);
    clock.step(100);
    await flushMicrotasks();

    // Now step b is in its 200ms delay phase.
    clock.step(0);
    clock.step(50);
    expect(bStarted).not.toHaveBeenCalled();

    seq.cancel();
    await seq.finished;

    expect(seq.playState).toBe("cancelled");
    expect(bStarted).not.toHaveBeenCalled();
    expect(cStarted).not.toHaveBeenCalled();
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("supports pause and resume during a sequence step delay", async () => {
    const a = document.createElement("div");
    const b = document.createElement("div");
    document.body.append(a, b);

    const bStarted = vi.fn();
    const seq = sequence([
      { target: a, opacity: [0, 1], duration: 50, easing: "linear" },
      { target: b, opacity: [0, 1], delay: 100, duration: 100, easing: "linear", onStart: bStarted },
    ]);

    clock.step(0);
    clock.step(50);
    await flushMicrotasks();

    clock.step(0);
    clock.step(50);
    expect(bStarted).not.toHaveBeenCalled();

    seq.pause();
    expect(seq.playState).toBe("paused");
    expect(scheduler.isRunning()).toBe(false);

    seq.resume();
    expect(seq.playState).toBe("running");
    expect(scheduler.isRunning()).toBe(true);

    clock.step(0);
    expect(bStarted).not.toHaveBeenCalled();

    clock.step(50);
    expect(bStarted).toHaveBeenCalledTimes(1);

    clock.step(100);
    await seq.finished;
    expect(seq.playState).toBe("finished");
    expect(b.style.opacity).toBe("1");
  });
});
