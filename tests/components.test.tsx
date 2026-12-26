import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Backdrop,
  CopyButton,
  CountUp,
  CustomCursor,
  Dock,
  KineticHeading,
  MOTION_CSS,
  Magnetic,
  Marquee,
  Modal,
  MotionStyles,
  PALETTES,
  Parallax,
  ParallaxImage,
  PillNav,
  ReactMotionProvider,
  Reveal,
  ScrollProgress,
  Sheet,
  SkillGrid,
  SkillStack,
  Skills,
  SplitText,
  SpotCard,
  Stagger,
  StaggerItem,
  TextScramble,
  ThemeToggle,
  TiltCard,
} from "../src/index";
import { MotionProvider, NavDrawer, PageTransitions, PaintReveal } from "../src/next/index";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    className,
    style,
  }: {
    src: string;
    alt: string;
    className?: string;
    style?: React.CSSProperties;
  }) => <img src={src} alt={alt} className={className} style={style} />,
}));

let container: HTMLDivElement;
let root: Root;
let originalAnimate: typeof Element.prototype.animate | undefined;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  originalAnimate = Element.prototype.animate;
  // happy-dom's Animation.cancel() rejects finished with AbortError when motion-dom stops on unmount.
  (Element.prototype as unknown as { animate?: unknown }).animate = undefined;
  delete document.documentElement.dataset.palette;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  if (originalAnimate !== undefined) {
    Element.prototype.animate = originalAnimate;
  }
  vi.restoreAllMocks();
});

describe("UI components (motion-engine)", () => {
  it("extracts runtime-only CSS including palette presets without Tailwind directives", () => {
    expect(PALETTES).toEqual(["sage", "ocean", "amber", "mono"]);
    expect(MOTION_CSS).toContain("--mo-ease");
    expect(MOTION_CSS).toContain('[data-palette="ocean"]');
    expect(MOTION_CSS).toContain('[data-palette="amber"]');
    expect(MOTION_CSS).toContain('[data-palette="mono"]');
    expect(MOTION_CSS).not.toContain("@theme");
    expect(MOTION_CSS).not.toContain("@source");
    expect(MOTION_CSS).not.toContain("@apply");
    act(() => {
      root.render(<MotionStyles />);
    });
    expect(document.head.innerHTML + container.innerHTML).toContain("motion-engine-core");
  });

  it("renders core motion primitives without errors", () => {
    act(() => {
      root.render(
        <div>
          <ScrollProgress />
          <Reveal>Hello</Reveal>
          <SpotCard>Card</SpotCard>
          <Magnetic>
            <button type="button">Pull</button>
          </Magnetic>
          <CountUp to={42} suffix="+" />
          <CopyButton value="hello@example.com" />
          <ThemeToggle />
          <SplitText text="Motion" />
          <SplitText text="Scroll reveal" by="word" trigger="view" />
        </div>,
      );
    });

    expect(container.textContent).toContain("Hello");
    expect(container.textContent).toContain("Card");
    expect(container.textContent).toContain("Pull");
    expect(container.textContent).toContain("0+");
    expect(container.textContent).toContain("Copy");
    expect(container.querySelector('[aria-label="Motion"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Scroll reveal"]')).not.toBeNull();
  });

  it("renders new motion components: Parallax, Stagger, Marquee, TextScramble, KineticHeading, TiltCard, PillNav", () => {
    const onSelect = vi.fn();
    act(() => {
      root.render(
        <div>
          <Parallax offset={24}>
            <span>Depth</span>
          </Parallax>
          <ParallaxImage src="/img.jpg" alt="Scenic" />
          <Stagger>
            <StaggerItem>Item A</StaggerItem>
            <StaggerItem>Item B</StaggerItem>
          </Stagger>
          <Marquee speed={20}>
            <span>Ticker</span>
          </Marquee>
          <TextScramble text="Decode" trigger="hover" />
          <KineticHeading text="Scroll scrubbed heading" />
          <TiltCard>
            <span>Tilt content</span>
          </TiltCard>
          <PillNav
            activeId="home"
            onSelect={onSelect}
            position="inline"
            items={[
              { id: "home", label: "Home" },
              { id: "about", label: "About" },
            ]}
          />
          <Dock
            activeId="one"
            position="bottom"
            items={[{ id: "one", label: "One", href: "#one" }]}
          />
        </div>,
      );
    });

    expect(container.textContent).toContain("Depth");
    expect(container.querySelector('img[alt="Scenic"]')).not.toBeNull();
    expect(container.textContent).toContain("Item A");
    expect(container.textContent).toContain("Ticker");
    expect(container.querySelector('[aria-label="Decode"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Scroll scrubbed heading"]')).not.toBeNull();
    expect(container.textContent).toContain("Tilt content");

    const aboutBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "About",
    );
    act(() => {
      aboutBtn?.click();
    });
    expect(onSelect).toHaveBeenCalledWith("about");
  });

  it("supports Modal and Sheet open/Escape close behavior", () => {
    const onModalClose = vi.fn();
    const onSheetClose = vi.fn();

    act(() => {
      root.render(
        <div>
          <Modal open title="Confirm" description="Details" onClose={onModalClose}>
            <button type="button">OK</button>
          </Modal>
          <Sheet open side="right" title="Filters" onClose={onSheetClose}>
            <button type="button">Apply</button>
          </Sheet>
        </div>,
      );
    });

    expect(container.textContent).toContain("Confirm");
    expect(container.textContent).toContain("Filters");

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(onModalClose).toHaveBeenCalledTimes(1);
    expect(onSheetClose).toHaveBeenCalledTimes(1);
  });

  it("toggles ThemeToggle data-theme attribute on click", async () => {
    document.documentElement.dataset.theme = "light";
    act(() => {
      root.render(<ThemeToggle />);
    });
    const btn = container.querySelector("button");
    expect(btn).not.toBeNull();
    await act(async () => {
      btn?.click();
      await Promise.resolve();
    });
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("supports SkillStack next/prev/keyboard navigation and custom empty state", () => {
    const groups = [
      { group: "Frontend", items: ["React", "Next.js"] },
      { group: "Backend", items: ["Node.js"] },
    ];
    act(() => {
      root.render(
        <div>
          <Backdrop />
          <Skills groups={groups} emptyTitle="Nothing left!" />
          <SkillStack groups={groups} />
          <SkillGrid groups={groups} />
        </div>,
      );
    });

    expect(container.textContent).toContain("Frontend");
    expect(container.textContent).toContain("Nothing left!");
    expect(container.textContent).toContain("All categories explored.");

    const carousel = container.querySelector('[role="group"][aria-roledescription="carousel"]');
    expect(carousel).not.toBeNull();
    act(() => {
      carousel?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    expect(container.textContent).toContain("02 / 02");
    act(() => {
      carousel?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
      );
    });
    expect(container.textContent).toContain("01 / 02");
  });

  it("supports ReactMotionProvider palette and injectStyles=false", () => {
    document.querySelectorAll('style[href="motion-engine-core"]').forEach((el) => el.remove());
    act(() => {
      root.render(
        <ReactMotionProvider palette="ocean" injectStyles={false} backdrop={false} cursor={false}>
          <CustomCursor />
          <span>SPA ready</span>
        </ReactMotionProvider>,
      );
    });
    expect(document.documentElement.dataset.palette).toBe("ocean");
    expect(container.textContent).toContain("SPA ready");
  });
});

describe("Next.js App Router components (motion-engine/next)", () => {
  it("opens and closes NavDrawer via button click and Escape", () => {
    act(() => {
      root.render(
        <NavDrawer
          links={[
            { href: "/", label: "Home" },
            { href: "/works", label: "Works" },
          ]}
          email="test@example.com"
        />,
      );
    });
    const trigger = container.querySelector('button[aria-controls="site-navigation"]');
    expect(trigger?.getAttribute("aria-expanded")).toBe("false");
    act(() => {
      (trigger as HTMLButtonElement | null)?.click();
    });
    expect(trigger?.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("test@example.com");

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(trigger?.getAttribute("aria-expanded")).toBe("false");
  });

  it("renders PaintReveal (supports keyboard reveal) and MotionProvider with palette/injectStyles", () => {
    act(() => {
      root.render(
        <MotionProvider monogram="ME" palette="amber" injectStyles={false}>
          <PageTransitions monogram="ME">
            <PaintReveal baseImage="/a.jpg" revealImage="/b.jpg" alt="Portrait" />
          </PageTransitions>
        </MotionProvider>,
      );
    });
    expect(document.documentElement.dataset.palette).toBe("amber");
    const paint = container.querySelector('[data-cursor="paint"]');
    expect(paint).not.toBeNull();
    act(() => {
      paint?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(container.querySelector('[data-phase="idle"]')).not.toBeNull();
  });
});
