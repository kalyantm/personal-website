import { useMemo, useState, type ReactNode } from "react";
import { pctLeft, rectPath } from "~/lib/fitness/chart";
import { addDays, MONTHS, parseISO, shortDate, signed } from "~/lib/fitness/format";
import {
  changeVsLastFullWeek,
  firstIndexAtOrAbove,
  projectRunBuild,
  RAMP_NAMES,
  RAMP_OPTIONS,
  runGates,
  type RampStyle,
} from "~/lib/fitness/run-build";
import type { DashboardData } from "~/lib/fitness/types";
import { ChartTip, ScrubInput, SectionHead, Segmented, Stat, useScrub } from "./ui/primitives";

const W = 760;
const BASE = 196;
const MAX_KM = 48;

export function RunBuild({
  run,
  thisWeek,
  hrv7,
  hrvBand,
  info,
}: {
  run: DashboardData["run"];
  thisWeek: { plan: number; done: number };
  hrv7: number;
  hrvBand: [number, number];
  info?: ReactNode;
}) {
  // Phase 1: no session feel yet, so nothing can put the ramp on hold
  const hold = false;
  const [style, setStyle] = useState<RampStyle>("steady");

  const weeks = useMemo(
    () =>
      projectRunBuild({
        history: run.history,
        current: { plan: thisWeek.plan, done: thisWeek.done, longRun: run.currentLongRun },
        ahead: run.ahead,
        rebuildFrom: run.rebuildFrom,
        peak: run.peak,
        style,
        hold,
        horizon: run.horizon,
      }),
    [run, thisWeek.plan, thisWeek.done, style, hold],
  );

  const n = weeks.length;
  const currentIdx = run.history.length;
  const slot = (W - 16) / n;
  const barW = slot * 0.6;
  const bx = (i: number) => 8 + slot * i + (slot - barW) / 2;
  const by = (km: number) => BASE - (km / MAX_KM) * 180;
  const refYear = parseISO(run.historyStart).getFullYear();
  const weekDate = (i: number) => addDays(run.historyStart, 7 * i);

  // One path per bar style keeps the SVG to a handful of nodes
  const paths = useMemo(() => {
    let act = "";
    let cur = "";
    let todo = "";
    let plan = "";
    let holdP = "";
    weeks.forEach((w, i) => {
      const x = bx(i);
      if (w.kind === "actual") act += rectPath(x, by(w.km), barW, BASE - by(w.km));
      else if (w.kind === "current") {
        const done = w.done ?? 0;
        cur += rectPath(x, by(done), barW, BASE - by(done));
        if (w.km > done) todo += rectPath(x, by(w.km), barW, by(done) - by(w.km));
      } else if (w.hold) holdP += rectPath(x, by(w.km), barW, BASE - by(w.km));
      else plan += rectPath(x, by(w.km), barW, BASE - by(w.km));
    });
    return { act, cur, todo, plan, hold: holdP };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeks, n]);

  const monthTicks = useMemo(() => {
    const ticks: { x: number; label: string }[] = [];
    for (let i = 0; i < n; i++) {
      const d = weekDate(i);
      if (i === 0 || d.getMonth() !== weekDate(i - 1).getMonth()) ticks.push({ x: bx(i) + barW / 2, label: MONTHS[d.getMonth()] });
    }
    return ticks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, run.historyStart]);

  const reach = firstIndexAtOrAbove(weeks, run.target, currentIdx);
  const reachLabel = reach > 0 ? shortDate(weekDate(reach), refYear) : null;
  const decision =
    (hold ? `Next increase on hold: one extra week at ${run.rebuildFrom} km before the ramp. ` : `Building from your ${run.rebuildFrom} km week: `) +
    (reachLabel ? `at ${RAMP_NAMES[style]} you reach ${run.target} km a week in the week of ${reachLabel}.` : `at ${RAMP_NAMES[style]} you stay under ${run.target} km a week in this window.`);

  const gates = runGates({ planned: thisWeek.plan, done: thisWeek.done, hrv7, hrvBand, longest: run.longestThisWeek, cap: run.singleRunCap });
  const nextWeekKm = weeks[currentIdx + 1]?.km ?? 0;

  const scrub = useScrub(n, 8 / W, "bins");
  const hi = scrub.index;
  const tip = hi === null ? null : describeWeek(hi);

  function describeWeek(i: number) {
    const w = weeks[i];
    const ch = changeVsLastFullWeek(weeks, i);
    const line1 =
      w.kind === "actual"
        ? `${w.km.toFixed(1)} km run${w.longRun ? ` · long run ${w.longRun} km` : ""}`
        : w.kind === "current"
          ? `${(w.done ?? 0).toFixed(1)} of ${w.km.toFixed(1)} km done`
          : `${w.km.toFixed(1)} km projected`;
    const line2 = ch === null ? "" : `${signed(ch)}% vs last full week`;
    const title = `Week of ${shortDate(weekDate(i), refYear)} · ${w.phase}`;
    return { title, line1, line2, text: [title, line1, line2].filter(Boolean).join(", ") };
  }

  return (
    <section aria-labelledby="build-h" className="fx-split-a">
      <SectionHead id="build-h" title="Run build" info={info} sub="How fast your running volume grows">
        <Segmented label="Ramp style" value={style} onChange={setStyle} options={RAMP_OPTIONS} />
      </SectionHead>

      <div className="fx-stats">
        <Stat label="This week" value={`${thisWeek.done.toFixed(1)} / ${thisWeek.plan.toFixed(0)} km`} />
        <Stat label="Next week, projected" value={`${nextWeekKm.toFixed(1)} km`} />
        <Stat label="Longest run, 30 days" value={`${(run.longest30 ?? 0).toFixed(1)} km`} />
        <Stat label="Single-run cap" value={`${run.singleRunCap} km`} />
      </div>

      <div className="fx-scrub" style={{ paddingTop: 60 }} {...scrub.surface}>
        {tip && hi !== null && (
          <ChartTip left={pctLeft(bx(hi) + barW / 2, W, 12, 88)}>
            <strong style={{ fontWeight: 600 }}>{tip.title}</strong>
            <br />
            {tip.line1}
            {tip.line2 && (
              <>
                <br />
                <span style={{ color: "var(--fx-text-2)" }}>{tip.line2}</span>
              </>
            )}
          </ChartTip>
        )}
        <svg viewBox={`0 0 ${W} 236`} style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }} role="img" aria-label={`Weekly running volume, ${currentIdx} weeks done and ${n - currentIdx - 1} projected. ${decision}`}>
          <path d={[10, 20, 30].map((k) => `M8 ${by(k).toFixed(1)}H${W - 8}`).join("")} className="fx-grid" />
          <text x="4" y={by(20) - 3} className="fx-ax fx-ax-halo">
            20
          </text>
          <text x="4" y={by(30) - 3} className="fx-ax fx-ax-halo">
            30
          </text>
          <line x1="8" y1={by(run.target)} x2={W - 8} y2={by(run.target)} className="fx-tgt" />
          <text x={W - 8} y={by(run.target) - 6} textAnchor="end" className="fx-ax-accent">
            {run.targetLabel}
          </text>
          <path d={paths.plan || "M0 0"} className="fx-b-plan" />
          <path d={paths.hold || "M0 0"} className="fx-b-hold" />
          <path d={paths.act || "M0 0"} className="fx-b-act" />
          <path d={paths.cur || "M0 0"} className="fx-b-cur" />
          <path d={paths.todo || "M0 0"} className="fx-b-todo" />
          {hi !== null && (
            <path d={rectPath(bx(hi) - 2.5, by(Math.max(weeks[hi].km, 2)) - 3, barW + 5, BASE - by(Math.max(weeks[hi].km, 2)) + 3)} className="fx-b-hov" />
          )}
          <line x1="8" y1={BASE} x2={W - 8} y2={BASE} className="fx-grid" />
          {monthTicks.map((t) => (
            <text key={`${t.label}-${t.x}`} x={t.x} y="214" textAnchor="middle" className="fx-ax">
              {t.label}
            </text>
          ))}
          <text x={bx(currentIdx) + barW / 2} y="230" textAnchor="middle" className="fx-ax-strong">
            This week
          </text>
        </svg>
        <ScrubInput
          count={n}
          value={hi ?? currentIdx}
          onChange={scrub.onRangeChange}
          onBlur={scrub.clear}
          label="Scrub weekly running volume"
          valueText={describeWeek(hi ?? currentIdx).text}
        />
      </div>

      <p className="fx-head" style={{ maxWidth: "62ch" }}>{decision}</p>

      <div className="fx-rule" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", columnGap: 32 }}>
        {gates.map((g) => (
          <div key={g.label} className="fx-gate">
            <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{g.label}</span>
              <span className="fx-micro">{g.detail}</span>
            </span>
            <span className="fx-gv" data-status={g.status}>
              {g.status === "pass" ? "Pass" : g.status === "hold" ? "Hold" : "In progress"}
            </span>
          </div>
        ))}
      </div>

      <p className="fx-micro" style={{ maxWidth: "70ch" }}>
        Why these rules: in a 532-runner trial the classic 10% rule prevented no injuries. Two things were linked to more: weekly jumps above 30% over two weeks,
        and single runs more than 10% past your longest in the last 30 days. So the projection takes small weekly steps, lightens every fourth week, and caps any
        single run at 10% past your longest in the last 30 days.
      </p>
    </section>
  );
}
