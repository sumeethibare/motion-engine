import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMediaQuery, useReducedMotion } from "../core/hooks";
import { EASE_FLUID, SPRING_CURSOR } from "../core/presets";

function createBrushStamp(size = 160): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const half = size / 2;

  const paintLobe = (cx: number, cy: number, r: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.58, `rgba(255,255,255,${(alpha * 0.88).toFixed(3)})`);
    g.addColorStop(0.84, `rgba(255,255,255,${(alpha * 0.34).toFixed(3)})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Multi-lobed soft organic paint brush (deterministic, zero external texture needed)
  paintLobe(half, half, half * 0.72, 1);
  paintLobe(half - half * 0.24, half - half * 0.12, half * 0.46, 0.92);
  paintLobe(half + half * 0.26, half - half * 0.08, half * 0.44, 0.9);
  paintLobe(half - half * 0.1, half + half * 0.25, half * 0.48, 0.9);
  paintLobe(half + half * 0.18, half + half * 0.22, half * 0.42, 0.86);
  paintLobe(half, half - half * 0.28, half * 0.36, 0.82);

  return c;
}

/**
 * Interactive canvas + Framer Motion brush reveal between two images.
 * Supports hover, click splash, drag, mobile double-tap paint mode, keyboard reveal,
 * and reduced-motion crossfade fallback.
 */
export function PaintReveal({
  baseImage,
  revealImage,
  alt = "Interactive image",
  brushSize = 156,
  fadeDuration = 0.65,
  showHint = true,
  hintText = "Hover or click to reveal",
  hintClassName = "bottom-3.5 left-3.5",
  paintIndicatorText = "Paint mode • Double tap to exit",
  className = "",
  aspectClassName = "aspect-[16/9]",
  frameClassName = "rounded-2xl border border-line bg-card/80 shadow-[0_1px_0_var(--mo-hl)_inset,0_20px_50px_-28px_rgba(28,32,27,0.3)]",
  objectPosition = "50% 50%",
  objectPosX = 0.5,
  objectPosY = 0.5,
  showInnerRing = true,
  priority = false,
}: {
  baseImage: string;
  revealImage: string;
  alt?: string;
  brushSize?: number;
  fadeDuration?: number;
  showHint?: boolean;
  hintText?: string;
  hintClassName?: string;
  paintIndicatorText?: string;
  className?: string;
  aspectClassName?: string;
  frameClassName?: string;
  objectPosition?: string;
  objectPosX?: number;
  objectPosY?: number;
  showInnerRing?: boolean;
  priority?: boolean;
}) {
  const reduce = useReducedMotion();
  const finePointer = useMediaQuery("(pointer: fine) and (hover: hover)");
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isHovering, setIsHovering] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isPaintMode, setIsPaintMode] = useState(false);
  const [reducedReveal, setReducedReveal] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);
  const smoothX = useSpring(cursorX, SPRING_CURSOR);
  const smoothY = useSpring(cursorY, SPRING_CURSOR);

  const engineRef = useRef<{
    maskCanvas: HTMLCanvasElement | null;
    maskCtx: CanvasRenderingContext2D | null;
    brushCanvas: HTMLCanvasElement | null;
    revealImg: HTMLImageElement | null;
    raf: number;
    lastTime: number;
    lastStampAt: number;
    fadeAccum: number;
    lastX: number | null;
    lastY: number | null;
    splashSeq: number;
    cssW: number;
    cssH: number;
    cw: number;
    ch: number;
    lastTapAt: number;
  }>({
    maskCanvas: null,
    maskCtx: null,
    brushCanvas: null,
    revealImg: null,
    raf: 0,
    lastTime: 0,
    lastStampAt: 0,
    fadeAccum: 0,
    lastX: null,
    lastY: null,
    splashSeq: 0,
    cssW: 0,
    cssH: 0,
    cw: 0,
    ch: 0,
    lastTapAt: 0,
  });

  useEffect(() => {
    if (reduce) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const eng = engineRef.current;
    if (!eng.maskCanvas) {
      eng.maskCanvas = document.createElement("canvas");
      eng.maskCtx = eng.maskCanvas.getContext("2d");
    }
    if (!eng.brushCanvas) {
      eng.brushCanvas = createBrushStamp(160);
    }

    let disposed = false;
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => {
      if (!disposed) eng.revealImg = img;
    };
    img.src = revealImage;

    const syncSize = () => {
      const r = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (w === eng.cssW && h === eng.cssH && cw === eng.cw && ch === eng.ch) return;
      eng.cssW = w;
      eng.cssH = h;
      eng.cw = cw;
      eng.ch = ch;
      canvas.width = cw;
      canvas.height = ch;
      if (eng.maskCanvas) {
        eng.maskCanvas.width = w;
        eng.maskCanvas.height = h;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(eng.raf);
      eng.raf = 0;
      eng.lastTime = 0;
      eng.fadeAccum = 0;
    };
  }, [revealImage, reduce]);

  const drawFrame = useCallback(
    function tick(now: number) {
      const eng = engineRef.current;
      const canvas = canvasRef.current;
      const vCtx = canvas?.getContext("2d");
      const mCanvas = eng.maskCanvas;
      const mCtx = eng.maskCtx;
      const img = eng.revealImg;
      eng.raf = 0;
      if (!canvas || !vCtx || !mCanvas || !mCtx) return;

      const dt = eng.lastTime
        ? Math.min(0.05, Math.max(0.001, (now - eng.lastTime) / 1000))
        : 1 / 60;
      eng.lastTime = now;

      // Accumulate fade to avoid 8-bit canvas alpha floor ghosting in Firefox & Chromium.
      eng.fadeAccum += dt / Math.max(0.25, fadeDuration);
      if (eng.fadeAccum >= 0.032) {
        mCtx.globalCompositeOperation = "destination-out";
        mCtx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, eng.fadeAccum).toFixed(3)})`;
        mCtx.fillRect(0, 0, eng.cssW, eng.cssH);
        mCtx.globalCompositeOperation = "source-over";
        eng.fadeAccum = 0;
      }

      if (now - eng.lastStampAt > fadeDuration * 1000 + 220) {
        mCtx.clearRect(0, 0, eng.cssW, eng.cssH);
        vCtx.clearRect(0, 0, eng.cw, eng.ch);
        eng.lastTime = 0;
        eng.fadeAccum = 0;
        return;
      }

      vCtx.globalCompositeOperation = "source-over";
      vCtx.clearRect(0, 0, eng.cw, eng.ch);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        vCtx.drawImage(mCanvas, 0, 0, eng.cw, eng.ch);
        vCtx.globalCompositeOperation = "source-in";

        // Match CSS object-cover alignment identically to the base <Image /> underneath.
        const ir = img.naturalWidth / img.naturalHeight;
        const cr = eng.cw / eng.ch;
        let dx = 0;
        let dy = 0;
        let dw = eng.cw;
        let dh = eng.ch;
        if (ir > cr) {
          dw = eng.ch * ir;
          dx = (eng.cw - dw) * objectPosX;
        } else {
          dh = eng.cw / ir;
          dy = (eng.ch - dh) * objectPosY;
        }
        vCtx.drawImage(img, dx, dy, dw, dh);
        vCtx.globalCompositeOperation = "source-over";
      }

      eng.raf = requestAnimationFrame(tick);
    },
    [fadeDuration, objectPosX, objectPosY],
  );

  const ensureLoop = useCallback(() => {
    const eng = engineRef.current;
    if (!eng.raf) {
      eng.raf = requestAnimationFrame(drawFrame);
    }
  }, [drawFrame]);

  const getScaledBrush = useCallback(
    (multiplier = 1) => {
      const w = engineRef.current.cssW || 600;
      const scale = w < 460 ? 0.62 : w < 720 ? 0.8 : 1;
      return brushSize * scale * multiplier;
    },
    [brushSize],
  );

  const stampAt = useCallback(
    (x: number, y: number, size: number, interpolate = true) => {
      const eng = engineRef.current;
      const mCtx = eng.maskCtx;
      const brush = eng.brushCanvas;
      if (!mCtx || !brush || !eng.cssW || !eng.cssH) return;

      const drawSingle = (px: number, py: number, s: number) => {
        mCtx.drawImage(brush, px - s / 2, py - s / 2, s, s);
      };

      if (interpolate && eng.lastX !== null && eng.lastY !== null) {
        const dx = x - eng.lastX;
        const dy = y - eng.lastY;
        const dist = Math.hypot(dx, dy);
        const step = Math.max(6, size * 0.16);
        const steps = Math.min(24, Math.ceil(dist / step));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          drawSingle(eng.lastX + dx * t, eng.lastY + dy * t, size);
        }
      } else {
        drawSingle(x, y, size);
      }

      eng.lastX = x;
      eng.lastY = y;
      eng.lastStampAt = performance.now();
      ensureLoop();
    },
    [ensureLoop],
  );

  const splashAt = useCallback(
    (x: number, y: number) => {
      const eng = engineRef.current;
      const base = getScaledBrush(1.4);
      stampAt(x, y, base, false);

      const mCtx = eng.maskCtx;
      const brush = eng.brushCanvas;
      if (!mCtx || !brush) return;

      const seed = ++eng.splashSeq * 2.39996;
      for (let i = 0; i < 5; i++) {
        const angle = seed + (i * Math.PI * 2) / 5 + (i % 2 === 0 ? 0.25 : -0.18);
        const radius = base * (0.34 + (i % 3) * 0.12);
        const droplet = base * (0.28 + ((i + eng.splashSeq) % 3) * 0.1);
        mCtx.drawImage(
          brush,
          x + Math.cos(angle) * radius - droplet / 2,
          y + Math.sin(angle) * radius - droplet / 2,
          droplet,
          droplet,
        );
      }
      eng.lastStampAt = performance.now();
      ensureLoop();
    },
    [getScaledBrush, stampAt, ensureLoop],
  );

  const revealBurst = useCallback(() => {
    const eng = engineRef.current;
    if (!eng.cssW || !eng.cssH) return;
    const w = eng.cssW;
    const h = eng.cssH;
    splashAt(w * 0.52, h * 0.42);
    splashAt(w * 0.44, h * 0.5);
    splashAt(w * 0.6, h * 0.36);
  }, [splashAt]);

  function getLocalPos(clientX: number, clientY: number) {
    const r = containerRef.current?.getBoundingClientRect();
    if (!r) return null;
    return { x: clientX - r.left, y: clientY - r.top };
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45, ease: EASE_FLUID }}
      className={className}
    >
      <div
        ref={containerRef}
        role="button"
        tabIndex={0}
        aria-label={`${alt}. Hover, click, or press Enter to reveal the image.`}
        data-cursor="paint"
        data-mo-no-fill="true"
        data-mo-no-magnet="true"
        style={{ touchAction: isPaintMode ? "none" : "pan-y" }}
        className={`group relative w-full ${aspectClassName} cursor-crosshair select-none overflow-hidden outline-offset-4 ${frameClassName}`}
        onPointerEnter={(e) => {
          if (reduce) {
            if (e.pointerType === "mouse") setReducedReveal(true);
            return;
          }
          if (e.pointerType !== "mouse") return;
          const p = getLocalPos(e.clientX, e.clientY);
          if (!p) return;
          cursorX.jump(p.x);
          cursorY.jump(p.y);
          smoothX.jump(p.x);
          smoothY.jump(p.y);
          engineRef.current.lastX = p.x;
          engineRef.current.lastY = p.y;
          setIsHovering(true);
          setHasInteracted(true);
          stampAt(p.x, p.y, getScaledBrush(0.95), false);
        }}
        onPointerMove={(e) => {
          if (reduce) return;
          if (e.pointerType === "touch") {
            if (!isPaintMode) return;
            const p = getLocalPos(e.clientX, e.clientY);
            if (p) stampAt(p.x, p.y, getScaledBrush(1.1), true);
            return;
          }
          const p = getLocalPos(e.clientX, e.clientY);
          if (!p) return;
          cursorX.set(p.x);
          cursorY.set(p.y);
          if (!isHovering) setIsHovering(true);
          if (!hasInteracted) setHasInteracted(true);
          stampAt(p.x, p.y, getScaledBrush(e.buttons > 0 ? 1.2 : 1), true);
        }}
        onPointerDown={(e) => {
          if (reduce) {
            setReducedReveal((v) => !v);
            return;
          }
          const p = getLocalPos(e.clientX, e.clientY);
          if (!p) return;
          setHasInteracted(true);
          if (e.pointerType === "touch") {
            const now = Date.now();
            const delta = now - engineRef.current.lastTapAt;
            engineRef.current.lastTapAt = now;
            if (delta > 0 && delta < 300) {
              setIsPaintMode((prev) => !prev);
            }
          }
          splashAt(p.x, p.y);
        }}
        onPointerLeave={() => {
          engineRef.current.lastX = null;
          engineRef.current.lastY = null;
          setIsHovering(false);
          if (reduce) setReducedReveal(false);
        }}
        onPointerCancel={() => {
          engineRef.current.lastX = null;
          engineRef.current.lastY = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setHasInteracted(true);
            if (reduce) {
              setReducedReveal((v) => !v);
            } else {
              revealBurst();
            }
          }
        }}
      >
        {/* Default visible base image (SSR/LCP optimized) */}
        <Image
          src={baseImage}
          alt={alt}
          fill
          priority={priority}
          sizes={showInnerRing ? "(max-width: 1024px) 100vw, 50vw" : "100vw"}
          style={{ objectPosition }}
          className="pointer-events-none object-cover"
        />

        {/* Reduced-motion fallback: smooth crossfade instead of brush painting */}
        {reduce ? (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{ opacity: reducedReveal ? 1 : 0 }}
            transition={{ duration: 0.28, ease: EASE_FLUID }}
            className="pointer-events-none absolute inset-0"
          >
            <Image
              src={revealImage}
              alt=""
              fill
              sizes={showInnerRing ? "(max-width: 1024px) 100vw, 50vw" : "100vw"}
              style={{ objectPosition }}
              className="object-cover"
            />
          </motion.div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full"
          />
        )}

        {/* Subtle inner glass highlight (card mode only) */}
        {showInnerRing && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15"
          />
        )}

        {/* Brush reticle while hovering (desktop fine pointer only) */}
        <AnimatePresence>
          {!reduce && finePointer && isHovering && (
            <motion.div
              key="brush-reticle"
              aria-hidden="true"
              style={{
                x: smoothX,
                y: smoothY,
                width: Math.round(brushSize * 0.42),
                height: Math.round(brushSize * 0.42),
                marginLeft: -Math.round(brushSize * 0.21),
                marginTop: -Math.round(brushSize * 0.21),
              }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 0.85, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.16, ease: EASE_FLUID }}
              className="pointer-events-none absolute top-0 left-0 rounded-full border border-paper/80 bg-paper/10 shadow-[0_0_0_1px_rgba(28,32,27,0.22)]"
            />
          )}
        </AnimatePresence>

        {/* Active mobile Paint Mode badge */}
        <AnimatePresence>
          {isPaintMode && (
            <motion.span
              key="paint-mode-pill"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: EASE_FLUID }}
              className="pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 rounded-full border border-paper/20 bg-ink/80 px-3.5 py-1.5 text-[0.7rem] font-medium whitespace-nowrap text-paper shadow-sm"
            >
              {paintIndicatorText}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Minimal idle hint pill */}
        <AnimatePresence>
          {showHint && !hasInteracted && !isPaintMode && (
            <motion.span
              key="paint-hint-pill"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.25, ease: EASE_FLUID, delay: 0.35 }}
              className={`pointer-events-none absolute z-20 inline-flex items-center gap-2 rounded-full border border-paper/25 bg-ink/65 px-3 py-1.5 text-[0.68rem] font-medium tracking-[0.02em] text-paper ${hintClassName}`}
            >
              <span className="size-1.5 rounded-full bg-flower-center" aria-hidden="true" />
              {hintText}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
