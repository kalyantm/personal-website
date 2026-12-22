import { useCallback, useState, type ChangeEvent, type PointerEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { cn } from "~/lib/utils";

// React 17 has no useId. The id only scopes framer-motion's layoutId, which never
// reaches the DOM, so a per-instance counter is enough (no hydration concerns).
let segCounter = 0;
function useStableId() {
  const [id] = useState(() => `s${++segCounter}`);
  return id;
}

/** Section title row: title (plus an optional info tip) and one line under it, controls on the right. */
export function SectionHead({ id, title, info, sub, children }: { id: string; title: string; info?: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="fx-sec-head">
      <div className="fx-sec-titles">
        <h2 id={id} className="fx-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {title}
          {info}
        </h2>
        {sub && <p className="fx-sub">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Segmented control: Radix ToggleGroup for keyboard and screen-reader behaviour,
 * with a thumb that slides between equal-width options. The spring is critically
 * damped (no overshoot) because it marks state.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  labelledBy,
  size,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  label?: string;
  labelledBy?: string;
  size?: "lg";
  className?: string;
}) {
  const id = useStableId();
  const reduce = useReducedMotion();
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v: string) => {
        if (v) onChange(v as T);
      }}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cn("fx-seg", size === "lg" && "fx-seg-lg", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className="fx-seg-item">
          {o.value === value && (
            <motion.span
              layoutId={`seg-${id}`}
              className="fx-seg-thumb"
              aria-hidden="true"
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 46 }}
            />
          )}
          <span style={{ position: "relative", zIndex: 1 }}>{o.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * Pointer scrubbing for SVG charts. Spread `surface` on the element that wraps
 * the <svg> (same width as the chart). `mode: "bins"` is for bar charts, `"points"` for lines.
 */
export function useScrub(count: number, padFraction: number, mode: "points" | "bins" = "points") {
  const [index, setIndex] = useState<number | null>(null);
  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      if (!r.width) return;
      const t = ((e.clientX - r.left) / r.width - padFraction) / (1 - 2 * padFraction);
      const raw = mode === "bins" ? Math.floor(t * count) : Math.round(t * (count - 1));
      setIndex(Math.max(0, Math.min(count - 1, raw)));
    },
    [count, padFraction, mode],
  );
  const clear = useCallback(() => setIndex(null), []);
  const onRangeChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setIndex(Number(e.target.value)), []);
  return { index, clear, onRangeChange, surface: { onPointerMove, onPointerLeave: clear } };
}

/** Visually hidden range input: keyboard and screen-reader access to a scrubbable chart. */
export function ScrubInput({
  count,
  value,
  onChange,
  onBlur,
  label,
  valueText,
}: {
  count: number;
  value: number;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
  label: string;
  valueText: string;
}) {
  return (
    <input
      type="range"
      className="sr-only"
      min={0}
      max={count - 1}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      aria-label={label}
      aria-valuetext={valueText}
    />
  );
}

/** Glass read-out that follows the scrub. The ScrubInput carries the same text for assistive tech. */
export function ChartTip({ left, children }: { left: string; children: ReactNode }) {
  return (
    <div className="fx-tip" style={{ left }} aria-hidden="true">
      {children}
    </div>
  );
}

/** A label over a number. No box: stats sit on the ground and line up by gap. */
export function Stat({ label, value, size = "md" }: { label: string; value: string; size?: "md" | "lg" }) {
  return (
    <div className="fx-stat">
      <span className="fx-cap">{label}</span>
      {size === "lg" ? (
        <span className="fx-large fx-num" style={{ fontSize: 30 }}>
          {value}
        </span>
      ) : (
        <span className="fx-num" style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.014em" }}>
          {value}
        </span>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Phase 2 components (todays-call.tsx, week-planner.tsx) still import these.
 * They aren't on the page in phase 1; restyle them when phase 2 lands.
 * -------------------------------------------------------------------------- */
export function GlassCard({ children, className, labelledBy }: { children: ReactNode; className?: string; labelledBy?: string; delay?: number }) {
  return (
    <section aria-labelledby={labelledBy} className={cn("fx-panel", className)}>
      {children}
    </section>
  );
}

export function Rise({ children, className, labelledBy }: { children: ReactNode; className?: string; labelledBy?: string; delay?: number }) {
  return (
    <section aria-labelledby={labelledBy} className={className}>
      {children}
    </section>
  );
}

export function StatTile({ label, value }: { label: string; value: string; size?: "sm" | "md" | "lg" }) {
  return <Stat label={label} value={value} />;
}
