import type {
  MotionProperty,
  NumericValue,
  ParsedNumericValue,
  PropertyMeta,
  TransformProperty,
} from "./types";

export const TRANSFORM_ORDER: readonly TransformProperty[] = [
  "translateX",
  "translateY",
  "translateZ",
  "scale",
  "scaleX",
  "scaleY",
  "rotate",
];

export const PROPERTY_META: Readonly<Record<MotionProperty, PropertyMeta>> = {
  opacity: { name: "opacity", defaultUnit: "", identity: 1, kind: "style" },
  translateX: { name: "translateX", defaultUnit: "px", identity: 0, kind: "transform" },
  translateY: { name: "translateY", defaultUnit: "px", identity: 0, kind: "transform" },
  translateZ: { name: "translateZ", defaultUnit: "px", identity: 0, kind: "transform" },
  scale: { name: "scale", defaultUnit: "", identity: 1, kind: "transform" },
  scaleX: { name: "scaleX", defaultUnit: "", identity: 1, kind: "transform" },
  scaleY: { name: "scaleY", defaultUnit: "", identity: 1, kind: "transform" },
  rotate: { name: "rotate", defaultUnit: "deg", identity: 0, kind: "transform" },
  width: { name: "width", defaultUnit: "px", identity: 0, kind: "dimension" },
  height: { name: "height", defaultUnit: "px", identity: 0, kind: "dimension" },
};

const NUMERIC_RE = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/i;

export function isMotionProperty(key: string): key is MotionProperty {
  return key in PROPERTY_META;
}

export function isTransformProperty(prop: MotionProperty): prop is TransformProperty {
  return PROPERTY_META[prop].kind === "transform";
}

export function getPropertyMeta(prop: MotionProperty): PropertyMeta {
  return PROPERTY_META[prop];
}

export function parseNumericValue(
  input: NumericValue,
  defaultUnit: string,
): ParsedNumericValue | null {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return { value: input, unit: defaultUnit };
  }
  const trimmed = input.trim();
  const match = NUMERIC_RE.exec(trimmed);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = match[2] && match[2].length > 0 ? match[2] : defaultUnit;
  return { value: num, unit };
}

export function interpolateNumber(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

export function formatValue(value: number, unit: string): string {
  const cleaned = Math.abs(value) < 1e-9 ? 0 : Math.round(value * 10000) / 10000;
  return unit ? `${cleaned}${unit}` : `${cleaned}`;
}

export function buildTransformString(
  transforms: Partial<Record<TransformProperty, string>>,
): string {
  const parts: string[] = [];
  for (const prop of TRANSFORM_ORDER) {
    const val = transforms[prop];
    if (val !== undefined && val !== "") {
      parts.push(`${prop}(${val})`);
    }
  }
  return parts.join(" ");
}
