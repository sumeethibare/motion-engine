import { motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { haptic } from "../core/haptics";
import { EASE_FLUID, MOTION, SPRING_CARD } from "../core/presets";
import { DEFAULT_SKILLS, pad, spotlight, type SkillGroup } from "../core/utils";

const TINTS = ["bg-accent-soft", "bg-clay-soft", "bg-paper-deep", "bg-flower-center/25"];

export interface SkillEmptyStateProps {
  emptyEyebrow?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  backLabel?: string;
  restartLabel?: string;
}

export function Skills({
  groups = DEFAULT_SKILLS,
  ...emptyState
}: {
  groups?: SkillGroup[];
} & SkillEmptyStateProps) {
  return (
    <div>
      <SkillStack groups={groups} {...emptyState} />
      <SkillGrid groups={groups} />
    </div>
  );
}

export function SkillStack({
  groups,
  emptyEyebrow = "End of stack",
  emptyTitle = "All categories explored.",
  emptyDescription = "You've gone through every category in this stack.",
  backLabel = "← Back",
  restartLabel = "Start again ↗",
}: {
  groups: SkillGroup[];
} & SkillEmptyStateProps) {
  const TOTAL = groups.length;
  const [index, setIndex] = useState(0);
  const [dirs, setDirs] = useState<number[]>(() => groups.map(() => -1));
  const finished = index >= TOTAL;

  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-260, 260], [-14, 14]);
  const dragOpacity = useTransform(dragX, [-220, 0, 220], [0.72, 1, 0.72]);
  const crossedRef = useRef(false);

  const next = useCallback(
    (side: number) => {
      if (index >= TOTAL) return;
      setDirs((d) => d.map((v, i) => (i === index ? side : v)));
      setIndex((cur) => cur + 1);
      dragX.set(0);
      crossedRef.current = false;
      haptic(index === TOTAL - 1 ? "success" : "medium");
    },
    [index, TOTAL, dragX],
  );

  const prev = useCallback(() => {
    if (index === 0) return;
    setIndex((cur) => Math.max(0, cur - 1));
    dragX.set(0);
    haptic("tap");
  }, [index, dragX]);

  const goTo = useCallback(
    (i: number) => {
      if (i === index) return;
      setIndex(i);
      dragX.set(0);
      haptic("select");
    },
    [index, dragX],
  );

  const restart = useCallback(() => {
    setIndex(0);
    dragX.set(0);
    haptic("toggle");
  }, [dragX]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      next(-1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  }

  function handleDrag(_e: unknown, info: PanInfo) {
    const p = Math.abs(info.offset.x) / MOTION.swipeDistance;
    if (p >= 1 && !crossedRef.current) {
      crossedRef.current = true;
      haptic("detent");
    } else if (p < 0.85 && crossedRef.current) {
      crossedRef.current = false;
      haptic("soft");
    }
  }

  function handleDragEnd(_e: unknown, info: PanInfo) {
    const commit =
      Math.abs(info.offset.x) > MOTION.swipeDistance ||
      (Math.abs(info.velocity.x) > 420 && Math.abs(info.offset.x) > 24);
    if (commit) {
      next(info.offset.x < 0 ? -1 : 1);
    } else {
      haptic("snap");
      crossedRef.current = false;
    }
  }

  const activeGroup = groups[index];

  return (
    <div className="md:hidden">
      <p className="sr-only" role="status">
        {finished || !activeGroup
          ? emptyEyebrow
          : `${activeGroup.group}, ${index + 1} of ${TOTAL}`}
      </p>

      <div
        className="relative mx-auto h-[380px] w-full max-w-[390px] touch-pan-y select-none outline-offset-8"
        role="group"
        aria-roledescription="carousel"
        aria-label="Skill categories. Swipe, tap or use arrow keys."
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        {groups.map((skill, i) => {
          const offset = i - index;
          const gone = offset < 0;
          const isActive = offset === 0;
          const dir = dirs[i] ?? -1;
          const stackPos = Math.min(Math.max(offset, 0), 3);
          const tint = skill.tint ?? TINTS[i % TINTS.length];

          return (
            <motion.div
              key={skill.group}
              aria-hidden={!isActive}
              className={`absolute inset-0 will-change-transform ${isActive ? "" : "pointer-events-none"}`}
              style={{
                zIndex: gone ? 40 + i : TOTAL - i,
                transformOrigin: "50% 100%",
              }}
              initial={false}
              animate={
                gone
                  ? { x: `${dir * 125}%`, y: 20, rotate: dir * 15, scale: 0.96, opacity: 0 }
                  : isActive
                    ? { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }
                    : {
                        x: 0,
                        y: stackPos * 14,
                        rotate: stackPos * 2,
                        scale: 1 - stackPos * 0.045,
                        opacity: offset > 2 ? 0 : 1 - offset * 0.14,
                      }
              }
              transition={SPRING_CARD}
            >
              <motion.div
                drag={isActive ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.85}
                dragSnapToOrigin
                onDrag={isActive ? handleDrag : undefined}
                onDragEnd={isActive ? handleDragEnd : undefined}
                onTap={isActive ? () => next(-1) : undefined}
                style={
                  isActive
                    ? {
                        x: dragX,
                        rotate: dragRotate,
                        opacity: dragOpacity,
                        transformOrigin: "50% 100%",
                      }
                    : undefined
                }
                className={`relative size-full overflow-hidden rounded-lg border border-ink/10 p-7 shadow-[0_1px_0_var(--mo-hl)_inset,0_16px_32px_-16px_rgba(28,32,27,0.22)] ${
                  isActive ? "cursor-grab active:cursor-grabbing" : ""
                } ${tint}`}
              >
                <span
                  aria-hidden="true"
                  className="absolute -top-2 right-4 text-[7.5rem] leading-none font-medium tracking-[-0.08em] text-ink/[0.06]"
                >
                  {pad(i + 1)}
                </span>
                <div className="relative flex items-center justify-between">
                  <span className="text-[0.68rem] font-medium tracking-[0.15em] text-ink/55 uppercase">
                    Toolkit / {pad(i + 1)}
                  </span>
                  <span className="text-xs text-ink/45 tabular-nums">{pad(TOTAL)}</span>
                </div>
                <h3 className="relative mt-12 text-[2rem] font-medium tracking-[-0.065em] text-ink">
                  {skill.group}
                </h3>
                <div className="relative mt-7 flex flex-wrap gap-2">
                  {skill.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-ink/15 bg-paper/60 px-3.5 py-2 text-[0.8rem] text-ink/80"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <div className="absolute right-7 bottom-6 left-7 flex items-center justify-between border-t border-ink/10 pt-4">
                  <span className="text-[0.7rem] text-ink/50">
                    {i === 0 ? "Swipe or tap to explore" : "Swipe to continue"}
                  </span>
                  <span className="text-sm text-ink/60" aria-hidden="true">
                    ↗
                  </span>
                </div>
              </motion.div>
            </motion.div>
          );
        })}

        <motion.div
          aria-hidden={!finished}
          initial={false}
          animate={finished ? { scale: 1, opacity: 1 } : { scale: 0.94, opacity: 0 }}
          transition={finished ? { ...SPRING_CARD, delay: 0.08 } : { duration: 0.18 }}
          className={`absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-line bg-card p-8 text-center ${
            finished ? "" : "pointer-events-none"
          }`}
        >
          <span className="text-[0.7rem] tracking-[0.15em] text-muted uppercase">
            {emptyEyebrow}
          </span>
          <h3 className="mt-5 text-2xl font-medium tracking-[-0.055em] text-ink">{emptyTitle}</h3>
          <p className="mt-3 text-sm text-ink-soft">{emptyDescription}</p>
          <div className="mt-7 flex items-center gap-6">
            <button
              type="button"
              onClick={prev}
              className="ulink pb-1 text-sm text-ink-soft hover:text-ink"
            >
              {backLabel}
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={restart}
              className="rounded-full bg-ink px-5 py-2.5 text-sm text-paper"
            >
              {restartLabel}
            </motion.button>
          </div>
        </motion.div>
      </div>

      <div className="mx-auto mt-6 flex max-w-[390px] items-center justify-between gap-4">
        <motion.button
          type="button"
          onClick={prev}
          disabled={index === 0}
          whileTap={{ scale: 0.9 }}
          aria-label="Previous skill"
          className="grid size-10 place-items-center rounded-full border border-line text-ink transition-[opacity,border-color] duration-200 disabled:opacity-30"
        >
          ←
        </motion.button>
        <div className="flex flex-1 flex-col items-center gap-3">
          <div className="flex items-center gap-1.5">
            {groups.map((s, i) => (
              <button
                key={s.group}
                type="button"
                aria-label={`Go to ${s.group}`}
                aria-current={i === index}
                onClick={() => goTo(i)}
                className="grid h-6 place-items-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ease-fluid ${
                    i === index ? "w-8 bg-accent" : i < index ? "w-3 bg-ink/30" : "w-3 bg-line"
                  }`}
                />
              </button>
            ))}
          </div>
          <span className="text-xs text-muted tabular-nums">
            {pad(Math.min(index + 1, TOTAL))} / {pad(TOTAL)}
          </span>
        </div>
        <motion.button
          type="button"
          onClick={() => next(-1)}
          disabled={finished}
          whileTap={{ scale: 0.9 }}
          aria-label="Next skill"
          className="grid size-10 place-items-center rounded-full bg-ink text-paper transition-opacity duration-200 disabled:opacity-30"
        >
          →
        </motion.button>
      </div>
    </div>
  );
}

export function SkillGrid({ groups }: { groups: SkillGroup[] }) {
  return (
    <div className="hidden md:block">
      <div className="grid grid-cols-2 gap-5 xl:grid-cols-4 [&:hover>:not(:hover)]:opacity-75">
        {groups.map((skill, i) => (
          <motion.div
            key={skill.group}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.06 }}
            transition={{ duration: 0.34, ease: EASE_FLUID, delay: i * 0.04 }}
          >
            <div
              className="spot lift group h-full rounded-2xl border border-line bg-card/70 p-6 hover:border-accent/60 xl:p-7"
              onPointerMove={spotlight}
            >
              <div className="relative">
                <div className="flex items-center justify-between text-[0.7rem] tracking-[0.12em] text-muted uppercase">
                  <span className="tabular-nums transition-colors duration-200 group-hover:text-accent">
                    {pad(i + 1)}
                  </span>
                  <span>{skill.items.length} skills</span>
                </div>
                <h3 className="mt-6 text-[1.22rem] leading-[1.25] font-medium tracking-[-0.04em] text-ink transition-transform duration-200 ease-fluid group-hover:translate-x-1">
                  {skill.group}
                </h3>
                <div className="mt-5 flex flex-wrap gap-2">
                  {skill.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-line bg-paper px-3 py-1.5 text-[0.8rem] text-ink-soft transition-[background-color,border-color,color,transform] duration-200 ease-fluid hover:-translate-y-0.5 hover:border-accent hover:bg-accent-soft hover:text-ink"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
