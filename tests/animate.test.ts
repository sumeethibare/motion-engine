import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { animate } from "../src/core/animate";
import { scheduler } from "../src/core/scheduler";
import { setReducedMotionPolicy } from "../src/browser/reduced-motion";

function createFakeClock() {
  let nextId = 1;
  let currentTime = 0;
  const pending = new Map<number, FrameRequestCallback>();

  const raf = vi.fn((cb: FrameRequestCallback) => {
    const id = nextId++;
    pending.set(id, cb);
    return id;
  });
  const caf = vi.fn((id: number) => {
    pending.delete(id);
  });

  vi.stubGlobal("requestAnimationFrame", raf);
  vi.stubGlobal("cancelAnimationFrame", caf);
  vi.spyOn(performance, "now").mockImplementation(() => currentTime);

  return {
    raf,
    caf,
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
    setTime(ms: number) {
      currentTime = ms;
    },
  };
}

describe("animate", () => {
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

  it("animates to completion and stops the RAF loop", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const onStart = vi.fn();
    const onUpdate = vi.fn();
    const onComplete = vi.fn();

    const handle = animate(el, {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 200,
      easing: "linear",
      onStart,
      onUpdate,
      onComplete,
    });

    expect(handle.playState).toBe("running");
    expect(scheduler.isRunning()).toBe(true);

    clock.step(0);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(el.style.opacity).toBe("0");
    expect(el.style.transform).toBe("translateY(20px)");

    clock.step(100);
    expect(el.style.opacity).toBe("0.5");
    expect(el.style.transform).toBe("translateY(10px)");

    clock.step(100);
    await handle.finished;

    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("1");
    expect(el.style.transform).toBe("translateY(0px)");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenLastCalledWith(1, { opacity: 1, translateY: 0 });
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("cancels before completion with no lingering RAF and resolves finished cleanly", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const onCancel = vi.fn();
    const onComplete = vi.fn();

    const handle = animate(el, {
      opacity: [0, 1],
      duration: 300,
      easing: "linear",
      onCancel,
      onComplete,
    });

    clock.step(0);
    clock.step(100);
    expect(handle.playState).toBe("running");

    handle.cancel();
    await handle.finished;

    expect(handle.playState).toBe("cancelled");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("supports restoreStyles: true on cancel", async () => {
    const el = document.createElement("div");
    el.style.opacity = "0.25";
    el.style.color = "rgb(255, 0, 0)";
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: [0.25, 1],
      duration: 200,
      easing: "linear",
      restoreStyles: true,
    });

    clock.step(0);
    clock.step(100);
    expect(Number(el.style.opacity)).toBeCloseTo(0.625, 3);

    handle.cancel();
    await handle.finished;

    expect(el.style.opacity).toBe("0.25");
    expect(el.style.color).toBe("rgb(255, 0, 0)");
  });

  it("supports pause and resume without drifting", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const handle = animate(el, {
      translateX: [0, 200],
      duration: 200,
      easing: "linear",
    });

    clock.step(0);
    clock.step(100);
    expect(el.style.transform).toBe("translateX(100px)");

    handle.pause();
    expect(handle.playState).toBe("paused");
    expect(scheduler.isRunning()).toBe(false);

    // Advance time while paused — should not move.
    clock.setTime(5000);
    expect(el.style.transform).toBe("translateX(100px)");

    handle.resume();
    expect(handle.playState).toBe("running");
    expect(scheduler.isRunning()).toBe(true);

    clock.step(0);
    expect(el.style.transform).toBe("translateX(100px)");

    clock.step(50);
    expect(el.style.transform).toBe("translateX(150px)");

    clock.step(50);
    await handle.finished;
    expect(el.style.transform).toBe("translateX(200px)");
    expect(handle.playState).toBe("finished");
  });

  it("handles zero duration immediately with no RAF scheduled", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const onStart = vi.fn();
    const onComplete = vi.fn();

    const handle = animate(el, {
      opacity: [0, 1],
      width: [0, 120],
      duration: 0,
      onStart,
      onComplete,
    });

    await handle.finished;
    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("1");
    expect(el.style.width).toBe("120px");
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(clock.raf).not.toHaveBeenCalled();
  });

  it("waits for delay before calling onStart and updating styles", async () => {
    const el = document.createElement("div");
    el.style.opacity = "0";
    document.body.appendChild(el);

    const onStart = vi.fn();
    const handle = animate(el, {
      opacity: [0, 1],
      delay: 100,
      duration: 100,
      easing: "linear",
      onStart,
    });

    clock.step(0);
    expect(onStart).not.toHaveBeenCalled();
    expect(el.style.opacity).toBe("0");

    clock.step(50);
    expect(onStart).not.toHaveBeenCalled();

    clock.step(50);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(el.style.opacity).toBe("0");

    clock.step(50);
    expect(el.style.opacity).toBe("0.5");

    clock.step(50);
    await handle.finished;
    expect(el.style.opacity).toBe("1");
  });

  it("animates multiple targets from a selector", async () => {
    document.body.innerHTML = `<div class="item"></div><div class="item"></div>`;
    const items = document.querySelectorAll<HTMLElement>(".item");

    const handle = animate(".item", {
      opacity: [0, 1],
      duration: 100,
      easing: "linear",
    });

    clock.step(0);
    clock.step(100);
    await handle.finished;

    expect(items[0]?.style.opacity).toBe("1");
    expect(items[1]?.style.opacity).toBe("1");
  });

  it("handles invalid selectors gracefully without throwing", async () => {
    const handle = animate(":::invalid[selector", {
      opacity: [0, 1],
      duration: 100,
    });

    await handle.finished;
    expect(handle.playState).toBe("finished");
    expect(clock.raf).not.toHaveBeenCalled();
  });

  it("cleans up detached elements gracefully without throwing", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
    });

    clock.step(0);
    clock.step(50);

    el.remove();
    clock.step(50);
    await handle.finished;

    expect(handle.playState).toBe("finished");
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("overrides conflicting properties cleanly while preserving non-conflicting ones", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const cancelA = vi.fn();
    const animA = animate(el, {
      translateX: [0, 100],
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
      onCancel: cancelA,
    });

    clock.step(0);
    clock.step(100);
    expect(el.style.transform).toBe("translateX(50px)");
    expect(el.style.opacity).toBe("0.5");

    // Start animB overriding only translateX; animA should keep animating opacity!
    const animB = animate(el, {
      translateX: [50, 200],
      scale: [1, 2],
      duration: 200,
      easing: "linear",
    });

    expect(cancelA).not.toHaveBeenCalled();

    clock.step(0);
    // Start frame of animB, animA continues to end
    clock.step(100);
    expect(el.style.opacity).toBe("1");
    expect(el.style.transform).toBe("translateX(125px) scale(1.5)");

    clock.step(100);
    await Promise.all([animA.finished, animB.finished]);

    expect(animA.playState).toBe("finished");
    expect(animB.playState).toBe("finished");
    expect(el.style.transform).toBe("translateX(200px) scale(2)");
  });

  it("preserves unrelated inline styles", async () => {
    const el = document.createElement("div");
    el.style.color = "navy";
    el.style.backgroundColor = "yellow";
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: [0, 1],
      rotate: [0, 90],
      duration: 100,
      easing: "linear",
    });

    clock.step(0);
    clock.step(100);
    await handle.finished;

    expect(el.style.color).toBe("navy");
    expect(el.style.backgroundColor).toBe("yellow");
    expect(el.style.opacity).toBe("1");
    expect(el.style.transform).toBe("rotate(90deg)");
  });

  it("supports finish() to jump straight to the end state", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const onComplete = vi.fn();
    const handle = animate(el, {
      opacity: [0, 1],
      height: [10, 80],
      duration: 500,
      onComplete,
    });

    handle.finish();
    await handle.finished;

    expect(handle.playState).toBe("finished");
    expect(el.style.opacity).toBe("1");
    expect(el.style.height).toBe("80px");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(scheduler.isRunning()).toBe(false);
  });

  it("does not wedge the shared scheduler when onUpdate throws", async () => {
    const elA = document.createElement("div");
    const elB = document.createElement("div");
    document.body.append(elA, elB);

    const handleA = animate(elA, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
      onUpdate: (progress) => {
        if (progress > 0) {
          throw new Error("onUpdate boom");
        }
      },
    });
    const handleB = animate(elB, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
    });

    clock.step(0);
    expect(() => clock.step(100)).toThrow("onUpdate boom");
    await handleA.finished;

    expect(handleA.playState).toBe("cancelled");
    expect(handleB.playState).toBe("running");
    expect(elB.style.opacity).toBe("0.5");
    expect(scheduler.isRunning()).toBe(true);

    clock.step(100);
    await handleB.finished;

    expect(handleB.playState).toBe("finished");
    expect(elB.style.opacity).toBe("1");
    expect(scheduler.isRunning()).toBe(false);
    expect(clock.pendingCount).toBe(0);
  });

  it("still resolves finished and keeps scheduler healthy when onComplete throws", async () => {
    const elA = document.createElement("div");
    const elB = document.createElement("div");
    document.body.append(elA, elB);

    const handleA = animate(elA, {
      opacity: [0, 1],
      duration: 100,
      easing: "linear",
      onComplete: () => {
        throw new Error("onComplete boom");
      },
    });
    const handleB = animate(elB, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
    });

    clock.step(0);
    expect(() => clock.step(100)).toThrow("onComplete boom");
    await handleA.finished;

    expect(handleA.playState).toBe("finished");
    expect(elA.style.opacity).toBe("1");
    expect(handleB.playState).toBe("running");
    expect(scheduler.isRunning()).toBe(true);

    clock.step(100);
    await handleB.finished;

    expect(handleB.playState).toBe("finished");
    expect(elB.style.opacity).toBe("1");
    expect(scheduler.isRunning()).toBe(false);
  });

  it("stops ticking if onStart cancels the animation", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const onUpdate = vi.fn();
    let handle!: ReturnType<typeof animate>;
    handle = animate(el, {
      opacity: [0, 1],
      duration: 200,
      onStart: () => {
        handle.cancel();
      },
      onUpdate,
    });

    clock.step(0);
    await handle.finished;

    expect(handle.playState).toBe("cancelled");
    expect(onUpdate).not.toHaveBeenCalled();
    expect(scheduler.isRunning()).toBe(false);
  });

  it("handles repeated pause/resume, cancel() while paused, and finish() while paused", async () => {
    const elA = document.createElement("div");
    const elB = document.createElement("div");
    document.body.append(elA, elB);

    const onCancel = vi.fn();
    const handleA = animate(elA, {
      translateX: [0, 100],
      duration: 200,
      easing: "linear",
      onCancel,
    });

    clock.step(0);
    clock.step(100);
    handleA.resume(); // no-op when running
    expect(handleA.playState).toBe("running");

    handleA.pause();
    handleA.pause(); // idempotent
    expect(handleA.playState).toBe("paused");
    expect(scheduler.isRunning()).toBe(false);

    clock.setTime(1000);
    handleA.resume();
    handleA.resume(); // idempotent
    expect(handleA.playState).toBe("running");
    clock.step(0);
    expect(elA.style.transform).toBe("translateX(50px)");

    handleA.pause();
    handleA.cancel();
    await handleA.finished;
    expect(handleA.playState).toBe("cancelled");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(scheduler.isRunning()).toBe(false);

    const onComplete = vi.fn();
    const handleB = animate(elB, {
      opacity: [0, 1],
      duration: 200,
      easing: "linear",
      onComplete,
    });

    clock.step(0);
    clock.step(50);
    handleB.pause();
    expect(handleB.playState).toBe("paused");

    handleB.finish();
    await handleB.finished;
    expect(handleB.playState).toBe("finished");
    expect(elB.style.opacity).toBe("1");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(scheduler.isRunning()).toBe(false);
  });

  it("handles NaN, Infinity, and negative duration/delay safely", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    // Negative duration clamps to 0; negative delay clamps to 0 -> instant completion.
    const hNeg = animate(el, {
      opacity: [0, 0.4],
      duration: -100,
      delay: -50,
    });
    await hNeg.finished;
    expect(hNeg.playState).toBe("finished");
    expect(el.style.opacity).toBe("0.4");

    // NaN duration defaults to 300ms; NaN delay defaults to 0.
    const hNaN = animate(el, {
      opacity: [0, 1],
      duration: Number.NaN,
      delay: Number.NaN,
      easing: "linear",
    });
    expect(hNaN.playState).toBe("running");
    clock.step(0);
    clock.step(150);
    expect(Number(el.style.opacity)).toBeCloseTo(0.5, 3);
    clock.step(150);
    await hNaN.finished;
    expect(el.style.opacity).toBe("1");

    // Zero duration + positive delay waits for delay before finishing.
    const hZeroDelay = animate(el, {
      opacity: [0, 0.8],
      duration: 0,
      delay: 100,
    });
    expect(hZeroDelay.playState).toBe("running");
    clock.step(0);
    clock.step(50);
    expect(hZeroDelay.playState).toBe("running");
    clock.step(50);
    await hZeroDelay.finished;
    expect(hZeroDelay.playState).toBe("finished");
    expect(el.style.opacity).toBe("0.8");
  });

  it("reads prior inline style state for single-value keyframes", async () => {
    const el = document.createElement("div");
    el.style.opacity = "0.2";
    el.style.transform = "translateX(40px)";
    document.body.appendChild(el);

    const handle = animate(el, {
      opacity: 1,
      translateX: 140,
      duration: 200,
      easing: "linear",
    });

    clock.step(0);
    expect(el.style.opacity).toBe("0.2");
    expect(el.style.transform).toBe("translateX(40px)");

    clock.step(100);
    expect(Number(el.style.opacity)).toBeCloseTo(0.6, 3);
    expect(el.style.transform).toBe("translateX(90px)");

    clock.step(100);
    await handle.finished;
    expect(el.style.opacity).toBe("1");
    expect(el.style.transform).toBe("translateX(140px)");
  });

  it("restores original transform on non-conflicting multi-property animations and does not duplicate base transforms", async () => {
    const el = document.createElement("div");
    el.style.transform = "skewX(10deg)";
    el.style.opacity = "0.3";
    document.body.appendChild(el);

    const animA = animate(el, {
      translateX: [0, 100],
      duration: 200,
      easing: "linear",
      restoreStyles: true,
    });
    const animB = animate(el, {
      rotate: [0, 90],
      opacity: [0.3, 1],
      duration: 200,
      easing: "linear",
      restoreStyles: true,
    });

    clock.step(0);
    clock.step(100);
    expect(el.style.transform).toBe("skewX(10deg) translateX(50px) rotate(45deg)");
    expect(Number(el.style.opacity)).toBeCloseTo(0.65, 3);

    clock.step(100);
    await Promise.all([animA.finished, animB.finished]);

    expect(el.style.transform).toBe("skewX(10deg)");
    expect(el.style.opacity).toBe("0.3");

    // Sequential animations with restoreStyles: false must not duplicate skewX(10deg).
    const seq1 = animate(el, {
      translateX: [0, 20],
      duration: 100,
      easing: "linear",
    });
    clock.step(0);
    clock.step(100);
    await seq1.finished;
    expect(el.style.transform).toBe("skewX(10deg) translateX(20px)");

    const seq2 = animate(el, {
      translateY: [0, 30],
      duration: 100,
      easing: "linear",
    });
    clock.step(0);
    clock.step(100);
    await seq2.finished;
    expect(el.style.transform).toBe("skewX(10deg) translateX(20px) translateY(30px)");
  });

  it("keeps new owner valid when displaced animation's onCancel throws", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);

    const animA = animate(el, {
      translateX: [0, 100],
      duration: 200,
      easing: "linear",
      onCancel: () => {
        throw new Error("cancel boom");
      },
    });

    clock.step(0);

    let animB!: ReturnType<typeof animate>;
    expect(() => {
      animB = animate(el, {
        translateX: [0, 50],
        duration: 100,
        easing: "linear",
      });
    }).toThrow("cancel boom");

    await animA.finished;
    expect(animA.playState).toBe("cancelled");

    // Force a fresh claim/write check via a third animation so we verify ownership wasn't corrupted.
    const animC = animate(el, {
      translateX: [0, 80],
      duration: 100,
      easing: "linear",
    });
    clock.step(0);
    clock.step(100);
    await animC.finished;
    expect(el.style.transform).toBe("translateX(80px)");
    expect(animB).toBeUndefined();
  });
});
