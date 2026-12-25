import { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scheduler } from "../src/core/scheduler";
import { useMotion } from "../src/react/use-motion";

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

describe("useMotion (React hook)", () => {
  let container: HTMLDivElement;
  let root: Root;
  let pending = new Map<number, FrameRequestCallback>();
  let nextId = 1;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    scheduler.clear();
    pending = new Map();
    nextId = 1;

    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const id = nextId++;
      pending.set(id, cb);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      pending.delete(id);
    });

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    scheduler.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function stepFrame(time: number): void {
    const callbacks = Array.from(pending.values());
    pending.clear();
    for (const cb of callbacks) {
      cb(time);
    }
  }

  it("renders cleanly during SSR without starting animations", () => {
    function SSRComponent() {
      const { ref } = useMotion<HTMLDivElement>({
        opacity: [0, 1],
        autoPlay: true,
      });
      return <div ref={ref}>Hello</div>;
    }

    const html = renderToString(<SSRComponent />);
    expect(html).toContain("Hello");
    expect(scheduler.isRunning()).toBe(false);
    expect(pending.size).toBe(0);
  });

  it("animates without causing React re-renders and cancels on unmount", () => {
    let renderCount = 0;
    let controls: ReturnType<typeof useMotion<HTMLDivElement>> | null = null;

    function Box() {
      renderCount += 1;
      const motion = useMotion<HTMLDivElement>({
        opacity: [0, 1],
        translateY: [20, 0],
        duration: 200,
        easing: "linear",
      });
      controls = motion;
      return <div ref={motion.ref}>Box</div>;
    }

    act(() => {
      root.render(<Box />);
    });

    const rendersAfterMount = renderCount;
    expect(rendersAfterMount).toBe(1);

    act(() => {
      controls?.play();
    });

    expect(scheduler.isRunning()).toBe(true);
    stepFrame(0);
    stepFrame(100);

    const div = container.firstElementChild as HTMLDivElement;
    expect(div.style.opacity).toBe("0.5");
    expect(div.style.transform).toBe("translateY(10px)");
    expect(renderCount).toBe(rendersAfterMount);

    // Unmount mid-animation must cancel active handle and stop RAF loop.
    act(() => {
      root.unmount();
    });
    expect(scheduler.isRunning()).toBe(false);
    expect(pending.size).toBe(0);
    // Re-create so afterEach unmount is clean.
    root = createRoot(container);
  });

  it("returns null when play() is called with ref.current === null", () => {
    let controls: ReturnType<typeof useMotion<HTMLDivElement>> | null = null;

    function Detached() {
      const motion = useMotion<HTMLDivElement>({ opacity: [0, 1] });
      controls = motion;
      return <div>No ref attached</div>;
    }

    act(() => {
      root.render(<Detached />);
    });

    let result: unknown = "unset";
    act(() => {
      result = controls?.play();
    });

    expect(result).toBeNull();
    expect(scheduler.isRunning()).toBe(false);
  });

  it("cleans up properly across React StrictMode double-mount and double play()", () => {
    let controls: ReturnType<typeof useMotion<HTMLDivElement>> | null = null;
    const onCancel = vi.fn();

    function AutoBox() {
      const motion = useMotion<HTMLDivElement>({
        opacity: [0, 1],
        duration: 200,
        easing: "linear",
        autoPlay: true,
        onCancel,
      });
      controls = motion;
      return <div ref={motion.ref}>Strict</div>;
    }

    act(() => {
      root.render(
        <StrictMode>
          <AutoBox />
        </StrictMode>,
      );
    });

    // StrictMode cancelled the first mount's animation and started the second cleanly.
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(scheduler.activeCount()).toBe(1);
    expect(scheduler.isRunning()).toBe(true);

    // Calling play() again cancels the prior active handle before starting a new one.
    act(() => {
      controls?.play({ translateX: [0, 50] });
    });

    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(scheduler.activeCount()).toBe(1);

    stepFrame(0);
    stepFrame(200);
    expect(scheduler.isRunning()).toBe(false);
    expect(pending.size).toBe(0);
  });
});
