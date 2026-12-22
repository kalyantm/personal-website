import { useMemo, useState, type ReactNode } from "react";
import { Toggle } from "~/components/ui/toggle";
import { cn } from "~/lib/utils";
import { pctLeft, rectPath, smoothPath } from "~/lib/fitness/chart";
import { addDays, dayLabel, formMeaning, MONTHS, signed, signedFixed } from "~/lib/fitness/format";
import type { DashboardData } from "~/lib/fitness/types";
import { ChartTip, ScrubInput, SectionHead, Stat, useScrub } from "./ui/primitives";

const W = 760;
type Series = "fitness" | "fatigue" | "form";

const SERIES: { key: Series; label: string; swatch: string }[] = [
  { key: "fitness", label: "Fitness", swatch: "fx-sw-ctl" },
  { key: "fatigue", label: "Fatigue", swatch: "fx-sw-atl" },
  { key: "form", label: "Form", swatch: "fx-sw-form" },
];

export function FitnessForm({ load, info }: { load: DashboardData["load"]; info?: ReactNode }) {
  const [show, setShow] = useState<Record<Series, boolean>>({ fitness: true, fatigue: true, form: true });
  const { days, todayIndex: today, raceIndex: race, startDate } = load;
  const n = days.length;
  const x = (i: number) => 8 + ((W - 16) * i) / Math.max(1, n - 1);
  // Phase 1 shows Garmin history only; the projected taper returns with a plan
  const projected = load.projected !== false && race < days.length;

  const g = useMemo(() => {
    const all = days.flatMap((d) => [d.fitness, d.fatigue]);
    const lo = Math.floor(Math.min(...all) - 4);
    const hi = Math.ceil(Math.max(...all) + 4);
    const y = (v: number) => 12 + (168 - 12) * (1 - (v - lo) / (hi - lo));
    const seg = (key: "fitness" | "fatigue", a: number, b: number) => smoothPath(days.slice(a, b + 1).map((d, j) => [x(a + j), y(d[key])]));
    const formMax = Math.max(...days.map((d) => Math.abs(d.form))) || 1;
    const bars = { posH: "", negH: "", posP: "", negP: "" };
    days.forEach((d, i) => {
      const h = Math.max(1, (Math.abs(d.form) / formMax) * 28);
      const r = rectPath(x(i) - 2.4, d.form >= 0 ? 222 - h : 222, 4.8, h);
      if (i <= today) {
        if (d.form >= 0) bars.posH += r;
        else bars.negH += r;
      } else if (d.form >= 0) bars.posP += r;
      else bars.negP += r;
    });
    const ticks = [0.2, 0.5, 0.8].map((k) => Math.round(lo + (hi - lo) * k));
    return {
      y,
      ticks,
      bars,
      fitHist: seg("fitness", 0, today),
      fitProj: today < n - 1 ? seg("fitness", today, n - 1) : "",
      fatHist: seg("fatigue", 0, today),
      fatProj: today < n - 1 ? seg("fatigue", today, n - 1) : "",
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, today, n]);

  const scrub = useScrub(n, 8 / W);
  const i = scrub.index ?? today;
  const d = days[i];
  const when = `${dayLabel(addDays(startDate, i))}${i > today ? " · projected" : i === today ? " · today" : ""}`;
  const meaning = formMeaning(d.form);
  const ramp = days[today].fitness - days[Math.max(0, today - 7)].fitness;
  const projX = (x(today) + x(Math.min(n - 1, today + 1))) / 2;
  const tickIdx = [0, Math.round(n / 3), Math.round((2 * n) / 3)];
  const load7 = (load.dailyLoad ?? []).slice(Math.max(0, today - 6), today + 1).reduce((a, b) => a + b, 0);

  const toggle = (k: Series) => setShow((s) => ({ ...s, [k]: !s[k] }));

  return (
    <section aria-labelledby="form-h" className="fx-sec" style={{ marginTop: 104 }}>
      <SectionHead id="form-h" title="Fitness and form" info={info} sub={projected ? "History from Garmin, projected to race day" : `The last ${n} days, from Garmin training load`}>
        <div role="group" aria-label="Show series" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {SERIES.map((s) => (
            <Toggle key={s.key} pressed={show[s.key]} onPressedChange={() => toggle(s.key)} className="fx-tog">
              <span className={cn("fx-sw", s.swatch)} aria-hidden="true" />
              {s.label}
            </Toggle>
          ))}
        </div>
      </SectionHead>

      <div className="fx-stats fx-rule" style={{ paddingTop: 24 }}>
        <Stat size="lg" label="Fitness" value={String(Math.round(days[today].fitness))} />
        <Stat size="lg" label="Fatigue" value={String(Math.round(days[today].fatigue))} />
        <Stat size="lg" label="Form today" value={signed(days[today].form)} />
        {projected ? <Stat size="lg" label="Race-day form" value={signed(days[race].form)} /> : <Stat size="lg" label="Load, last 7 days" value={String(Math.round(load7))} />}
        <Stat size="lg" label="7-day ramp" value={signedFixed(ramp)} />
      </div>

      <div className="fx-scrub" style={{ paddingTop: 76 }} {...scrub.surface}>
        {scrub.index !== null && (
          <ChartTip left={pctLeft(x(i), W, 14, 86)}>
            <strong style={{ fontWeight: 600 }}>{when}</strong>
            <br />
            Fitness <strong className="fx-num" style={{ fontWeight: 600 }}>{Math.round(d.fitness)}</strong> · Fatigue <strong className="fx-num" style={{ fontWeight: 600 }}>{Math.round(d.fatigue)}</strong> · Form{" "}
            <strong className="fx-num" style={{ fontWeight: 600 }}>{signed(d.form)}</strong>
            <br />
            <span style={{ color: "var(--fx-text-2)" }}>{meaning}</span>
          </ChartTip>
        )}
        <svg
          viewBox={`0 0 ${W} 280`}
          style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }}
          role="img"
          aria-label={
            projected
              ? `Fitness, fatigue and form over ${today + 1} days with a projected taper to race day. Form today ${signed(days[today].form)}, projected race-day form ${signed(days[race].form)}.`
              : `Fitness, fatigue and form over the last ${n} days from Garmin training load. Form today ${signed(days[today].form)}.`
          }
        >
          {projected && (
            <>
              <rect x={projX} y="2" width={W - projX} height="256" rx="10" className="fx-proj-bg" />
              <text x={(projX + W) / 2} y="18" textAnchor="middle" className="fx-ax">
                Projected
              </text>
            </>
          )}
          <path d={g.ticks.map((t) => `M8 ${g.y(t).toFixed(1)}H${W - 8}`).join("")} className="fx-grid" />
          {g.ticks.map((t) => (
            <text key={t} x="10" y={g.y(t) - 4} className="fx-ax fx-ax-halo">
              {t}
            </text>
          ))}
          <line x1="8" y1="222" x2={W - 8} y2="222" className="fx-grid" />
          <text x="10" y="196" className="fx-ax fx-ax-halo">
            Form
          </text>
          {show.form && (
            <>
              <path d={g.bars.posH || "M0 0"} className="fx-bar-pos" />
              <path d={g.bars.negH || "M0 0"} className="fx-bar-neg" />
              <path d={g.bars.posP || "M0 0"} className="fx-bar-pos fx-proj" />
              <path d={g.bars.negP || "M0 0"} className="fx-bar-neg fx-proj" />
            </>
          )}
          {show.fatigue && (
            <>
              <path d={g.fatHist} className="fx-ln-atl" />
              {projected && <path d={g.fatProj} className="fx-ln-atl fx-dash" />}
            </>
          )}
          {show.fitness && (
            <>
              <path d={g.fitHist} className="fx-ln-ctl" />
              {projected && <path d={g.fitProj} className="fx-ln-ctl fx-dash" />}
            </>
          )}
          <line x1={x(today)} y1="10" x2={x(today)} y2="252" className="fx-mark" />
          {scrub.index !== null && (
            <>
              <line x1={x(i)} y1="10" x2={x(i)} y2="252" className="fx-hov" />
              {show.fitness && <circle cx={x(i)} cy={g.y(d.fitness)} r="4.5" className="fx-dot-ctl" />}
              {show.fatigue && <circle cx={x(i)} cy={g.y(d.fatigue)} r="4.5" className="fx-dot-atl" />}
            </>
          )}
          {tickIdx.map((t, k) => {
            if (!projected && x(t) > W - 90) return null;
            const date = addDays(startDate, t);
            return (
              <text key={t} x={x(t)} y="274" textAnchor={k === 0 ? "start" : "middle"} className="fx-ax">
                {`${MONTHS[date.getMonth()]} ${date.getDate()}`}
              </text>
            );
          })}
          <text x={projected ? x(today) - 4 : W - 8} y="274" textAnchor="end" className="fx-ax-strong">
            Today
          </text>
          {projected && (
            <text x={W - 8} y="274" textAnchor="end" className="fx-ax-strong">
              {load.raceLabel}
            </text>
          )}
        </svg>
        <ScrubInput
          count={n}
          value={i}
          onChange={scrub.onRangeChange}
          onBlur={scrub.clear}
          label="Scrub fitness, fatigue and form by day"
          valueText={`${when}: fitness ${Math.round(d.fitness)}, fatigue ${Math.round(d.fatigue)}, form ${signed(d.form)}. ${meaning}`}
        />
      </div>

      <div className="fx-rule" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "20px 40px", paddingTop: 24 }}>
        <Explainer swatch="fx-sw-ctl" title="Fitness">
          Your average training load over about six weeks. It rises slowly, and it’s the number you’re building.
        </Explainer>
        <Explainer swatch="fx-sw-atl" title="Fatigue">
          Your load over the last week. It jumps after hard days and drops fast when you rest.
        </Explainer>
        <Explainer swatch="fx-sw-form" title="Form">
          Fitness minus fatigue. Negative in a hard week is normal. Before a race you want it positive, about +10 to +25.
        </Explainer>
      </div>
    </section>
  );
}

function Explainer({ swatch, title, children }: { swatch: string; title: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 600 }}>
        <span className={cn("fx-sw", swatch)} aria-hidden="true" />
        {title}
      </span>
      <p className="fx-cap">{children}</p>
    </div>
  );
}
