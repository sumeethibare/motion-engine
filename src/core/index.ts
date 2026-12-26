export {
  EASE_EXIT,
  EASE_FLUID,
  EASE_WIPE,
  MOTION,
  PALETTES,
  SPRING_CARD,
  SPRING_CURSOR,
  SPRING_DRAWER,
  SPRING_GLOW,
  SPRING_MAGNET,
  SPRING_SCROLL,
  SPRING_SNAPPY,
  type PaletteName,
} from "./presets";

export { HAPTICS, haptic, type HapticName, type HapticPattern } from "./haptics";

export {
  isMotionHydrated,
  markMotionHydrated,
  subscribeMotionHydrated,
} from "./hydration";

export {
  getLayoutGen,
  subscribeScroll,
  watchInView,
  type InViewWatcher,
  type ScrollSubscriber,
} from "./scroll";

export {
  useBodyScrollLock,
  useInView,
  useMediaQuery,
  useReducedMotion,
  useScrollProgress,
  useTheme,
  type ThemeMode,
  type UseInViewOptions,
} from "./hooks";

export {
  DEFAULT_ROUTE_LABELS,
  DEFAULT_SKILLS,
  pad,
  spotlight,
  type NavLink,
  type SkillGroup,
} from "./utils";
