// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  animate,
  parallel,
  prefersReducedMotion,
  sequence,
} from "../src/index";

describe("SSR safety (node environment)", () => {
  it("has no window or document globals and never throws on import or animate()", async () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(prefersReducedMotion()).toBe(false);

    const handle = animate(".box", {
      opacity: [0, 1],
      translateY: [16, 0],
      duration: 300,
    });

    await handle.finished;
    expect(handle.playState).toBe("finished");

    const seq = sequence([
      { target: ".a", opacity: [0, 1], duration: 100 },
      { target: ".b", translateX: [0, 50], duration: 100 },
    ]);
    await seq.finished;
    expect(seq.playState).toBe("finished");

    const grp = parallel([{ target: ".c", scale: [0.9, 1], duration: 100 }]);
    await grp.finished;
    expect(grp.playState).toBe("finished");
  });
});
