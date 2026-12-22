import { useEffect, useMemo, useState, type CSSProperties, type PointerEvent } from "react";

/*
 * The week as seven isometric solids, one per day, drawn in a single hairline
 * stroke (after Hairline's rules: geometry instead of labels, emphasis by stroke
 * weight, springs instead of timers). Height is minutes trained that day, from
 * Garmin. Today is drawn heavier; hovering moves the emphasis and lifts that day.
 * Words live in the read-out under the drawing.
 */

const W = 400;
const H = 340;
const RX = 32 * 1.15;
const RY = RX * 0.57735; // tan 30°: isometric
const ROUND = 0.22; // corner rounding, as a share of each edge
const X0 = 58;
const Y0 = 140;
const STEP = 54.5; // distance between solids along the isometric axis
const DX = STEP * 0.866;
const DY = STEP * 0.5;
const MAX_PX = 125; // tallest solid, so a long ride still fits

type P = [number, number];
const lerp = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const f2 = (p: P) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;

/** Rounded rhombus (top and bottom rings), its visible front half, and the two side lines. */
function geometry() {
  const V: Record<"T" | "R" | "B" | "L", P> = { T: [0, -RY], R: [RX, 0], B: [0, RY], L: [-RX, 0] };
  const NB = { T: ["L", "R"], R: ["T", "B"], B: ["R", "L"], L: ["B", "T"] } as const;
  const PA = {} as Record<keyof typeof V, P>;
  const PB = {} as Record<keyof typeof V, P>;
  (Object.keys(V) as (keyof typeof V)[]).forEach((k) => {
    PA[k] = lerp(V[k], V[NB[k][0]], ROUND);
    PB[k] = lerp(V[k], V[NB[k][1]], ROUND);
  });
  let ring = `M${f2(PB.T)}`;
  (["R", "B", "L", "T"] as const).forEach((k) => {
    ring += ` L${f2(PA[k])} Q${f2(V[k])} ${f2(PB[k])}`;
  });
  ring += " Z";
  const mid = (k: keyof typeof V): P => [0.25 * PA[k][0] + 0.5 * V[k][0] + 0.25 * PB[k][0], 0.25 * PA[k][1] + 0.5 * V[k][1] + 0.25 * PB[k][1]];
  const mL = mid("L");
  const mR = mid("R");
  const front = `M${f2(mL)} Q${f2(lerp(PA.L, V.L, 0.5))} ${f2(PA.L)} L${f2(PB.B)} Q${f2(V.B)} ${f2(PA.B)} L${f2(PB.R)} Q${f2(lerp(V.R, PB.R, 0.5))} ${f2(mR)}`;
  const sides = `M${mL[0].toFixed(2)} 0 V-1 M${mR[0].toFixed(2)} 0 V-1`;
  return { ring, front, sides, bodyX: mL[0], bodyW: mR[0] - mL[0] };
}

export interface FigureDay {
  minutes: number;
  /** Read-out lines shown when this day has the emphasis */
  title: string;
  detail: string;
  /** Hasn't happened yet: drawn faint */
  future?: boolean;
}

export function WeekFigure({ days, todayIndex, label }: { days: FigureDay[]; todayIndex: number; label: string }) {
  const geo = useMemo(geometry, []);
  const [hover, setHover] = useState<number | null>(null);
  // Solids grow from flat once, on first paint, with a small stagger
  const [grown, setGrown] = useState(false);
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const a = window.setTimeout(() => setGrown(true), 120);
    const b = window.setTimeout(() => setEntering(false), 1400);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  const pxPerMin = Math.min(1.09, MAX_PX / Math.max(1, ...days.map((d) => d.minutes)));

  // Hit-test against the resting layout: project the pointer onto the isometric axis
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const i = Math.max(0, Math.min(days.length - 1, Math.round(((px - X0) * 0.866 + (py - Y0) * 0.5) / STEP)));
    if (i !== hover) setHover(i);
  };

  const hi = hover ?? todayIndex;
  const shown = days[hi];

  return (
    <figure className="fx-hero-fig fx-enter fx-enter-2">
      <div className="fx-fig" role="img" aria-label={label} onPointerMove={onPointerMove} onPointerLeave={() => setHover(null)}>
        {days.map((day, i) => {
          const cx = X0 + i * DX;
          const cy = Y0 + i * DY;
          const h = grown ? Math.round(day.minutes * pxPerMin * 10) / 10 : 0;
          const style = {
            left: `${(((cx - 44) / W) * 100).toFixed(2)}%`,
            top: `${(((cy - 170) / H) * 100).toFixed(2)}%`,
            "--fx-d": entering ? `${i * 60}ms` : "0ms",
          } as CSSProperties;
          return (
            <svg
              key={i}
              className="fx-prism"
              data-hi={i === hi ? "true" : undefined}
              data-future={day.future ? "true" : undefined}
              viewBox="-44 -170 88 200"
              aria-hidden="true"
              style={style}
            >
              <g className="fx-pr-lift" style={{ transform: `translateY(${hover === i ? -8 : 0}px)` }}>
                <path className="fx-pr-fill" d={geo.ring} />
                <rect className="fx-pr-fill fx-pr-grow" x={geo.bodyX} y={-1} width={geo.bodyW} height={1} style={{ transform: `scaleY(${h})` }} />
                <path className="fx-pr-fill fx-pr-rise" d={geo.ring} style={{ transform: `translateY(${-h}px)` }} />
                <path className="fx-pr-ln" d={geo.front} />
                <path className="fx-pr-ln fx-pr-grow" d={geo.sides} vectorEffect="non-scaling-stroke" style={{ transform: `scaleY(${h})` }} />
                <path className="fx-pr-ln fx-pr-rise" d={geo.ring} style={{ transform: `translateY(${-h}px)` }} />
              </g>
            </svg>
          );
        })}
      </div>
      <figcaption aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: 2, minHeight: 48 }}>
        <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>{shown.title}</span>
        <span className="fx-cap">{shown.detail}</span>
      </figcaption>
    </figure>
  );
}
