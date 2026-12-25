import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionScheduler } from "../src/core/scheduler";

describe("MotionScheduler", () => {
  let nextId = 1;
  let pending = new Map<number, FrameRequestCallback>();
  let rafSpy: ReturnType<typeof vi.fn>;
  let cancelSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    nextId = 1;
    pending = new Map();
    rafSpy = vi.fn((cb: FrameRequestCallback) => {
      const id = nextId++;
      pending.set(id, cb);
      return id;
    });
    cancelSpy = vi.fn((id: number) => {
      pending.delete(id);
    });
    vi.stubGlobal("requestAnimationFrame", rafSpy);
    vi.stubGlobal("cancelAnimationFrame", cancelSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function flushFrame(time: number): void {
    const callbacks = Array.from(pending.values());
    pending.clear();
    for (const cb of callbacks) {
      cb(time);
    }
  }

  it("runs a single shared RAF loop across multiple concurrent tasks", () => {
    const scheduler = new MotionScheduler();
    const taskA = vi.fn(() => true);
    const taskB = vi.fn(() => true);

    scheduler.add(taskA);
    scheduler.add(taskB);

    expect(rafSpy).toHaveBeenCalledTimes(1);
    expect(scheduler.activeCount()).toBe(2);
    expect(scheduler.isRunning()).toBe(true);

    flushFrame(16);
    expect(taskA).toHaveBeenCalledWith(16);
    expect(taskB).toHaveBeenCalledWith(16);
    expect(rafSpy).toHaveBeenCalledTimes(2);

    scheduler.clear();
  });

  it("stops the RAF loop completely when all tasks finish", () => {
    const scheduler = new MotionScheduler();
    let ticks = 0;

    scheduler.add(() => {
      ticks += 1;
      return ticks < 2;
    });

    expect(scheduler.isRunning()).toBe(true);
    flushFrame(16);
    expect(scheduler.isRunning()).toBe(true);
    expect(pending.size).toBe(1);

    flushFrame(32);
    expect(scheduler.activeCount()).toBe(0);
    expect(scheduler.isRunning()).toBe(false);
    expect(pending.size).toBe(0);
    expect(rafSpy).toHaveBeenCalledTimes(2);
  });

  it("cancels the pending RAF handle when the last task is removed", () => {
    const scheduler = new MotionScheduler();
    const task = vi.fn(() => true);

    scheduler.add(task);
    expect(scheduler.isRunning()).toBe(true);
    expect(pending.size).toBe(1);

    scheduler.remove(task);
    expect(scheduler.isRunning()).toBe(false);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(pending.size).toBe(0);
  });

  it("isolates throwing tasks, continues sibling tasks, and keeps the RAF loop alive", () => {
    const scheduler = new MotionScheduler();
    const badTask = vi.fn(() => {
      throw new Error("boom");
    });
    let goodTicks = 0;
    const goodTask = vi.fn(() => {
      goodTicks += 1;
      return goodTicks < 2;
    });

    scheduler.add(badTask);
    scheduler.add(goodTask);

    expect(() => flushFrame(16)).toThrow("boom");
    expect(goodTask).toHaveBeenCalledTimes(1);
    expect(badTask).toHaveBeenCalledTimes(1);
    // Throwing task is dropped while sibling keeps the loop scheduled.
    expect(scheduler.activeCount()).toBe(1);
    expect(scheduler.isRunning()).toBe(true);
    expect(pending.size).toBe(1);

    flushFrame(32);
    expect(goodTask).toHaveBeenCalledTimes(2);
    expect(scheduler.activeCount()).toBe(0);
    expect(scheduler.isRunning()).toBe(false);
  });
});
