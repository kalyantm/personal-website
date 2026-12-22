import { useMemo, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "~/components/ui/dialog";
import { cn } from "~/lib/utils";
import { pctLeft } from "~/lib/fitness/chart";
import { bandStatus, rangeOptionsFor, sheetGeometry, sheetSeries, sparkline, type RangeKey } from "~/lib/fitness/recovery";
import { minutesToHM } from "~/lib/fitness/format";
import type { MetricId, RecoveryMetric, TodayBreakdown } from "~/lib/fitness/types";
import { RecoveryInfo } from "./section-info";
import { ChartTip, ScrubInput, SectionHead, Segmented, useScrub } from "./ui/primitives";

const statusDot = (m: RecoveryMetric) => (m.tone === "bad" ? "fx-dot-bad" : m.tone === "warn" ? "fx-dot-warn" : m.tone === "good" ? "fx-dot-ok" : "fx-dot-mute");

export function Recovery({ metrics, todayISO, themeClass }: { metrics: RecoveryMetric[]; todayISO: string; themeClass: string }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the dialog can animate out with its content intact
  const [shownId, setShownId] = useState<MetricId>(metrics[0].id);
  const [range, setRange] = useState<RangeKey>("30");
  const metric = metrics.find((m) => m.id === shownId) ?? metrics[0];

  return (
    <section aria-labelledby="rec-h" className="fx-sec" style={{ marginTop: 104 }}>
      <SectionHead
        id="rec-h"
        title="Recovery"
        info={<RecoveryInfo />}
        sub="These five share inputs and move together, so read them as one signal. Select one for detail."
      />
      <div className="fx-strip">
        {metrics.map((m) => (
          <RecoveryTile
            key={m.id}
            metric={m}
            onOpen={() => {
              setShownId(m.id);
              const opts = rangeOptionsFor(m);
              setRange(opts.some((o) => o.value === "30") ? "30" : opts[opts.length - 1].value);
              setOpen(true);
            }}
          />
        ))}
      </div>

      {/* Radix Dialog: focus trap, scroll lock, Escape and focus return */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className={cn("fx", themeClass, "fx-sheet")}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <p style={{ fontSize: 14, fontWeight: 600 }}>{metric.name}</p>
              <DialogTitle asChild>
                <h2 style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 10, lineHeight: 1 }}>
                  <span className="fx-large fx-num" style={{ fontSize: 52 }}>
                    {metric.value}
                  </span>
                  {metric.unit && <span className="fx-sub">{metric.unit}</span>}
                  <span className="fx-tile-st" style={{ fontSize: 13 }}>
                    <span className={cn("fx-dot", statusDot(metric))} aria-hidden="true" />
                    {metric.status}
                  </span>
                </h2>
              </DialogTitle>
              <DialogDescription className="fx-cap">{metric.sub}</DialogDescription>
            </div>
            <DialogClose asChild>
              <button type="button" className="fx-iconbtn" aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </DialogClose>
          </div>

          <Segmented label="Time range" value={range} onChange={setRange} options={rangeOptionsFor(metric)} className="fx-self-start" />

          {range === "today" && !metric.intraday && metric.todayBreakdown ? (
            <BreakdownBody key={`${metric.id}-today`} breakdown={metric.todayBreakdown} />
          ) : (
            <SheetBody key={`${metric.id}-${range}`} metric={metric} range={range} todayISO={todayISO} />
          )}

          <div className="fx-rule" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px 28px", paddingTop: 18 }}>
            <TextBlock label="How to read it">{metric.read}</TextBlock>
            <TextBlock label="Your rule">{metric.rule}</TextBlock>
            <TextBlock label="Evidence" muted>
              {metric.evidence}
            </TextBlock>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function RecoveryTile({ metric, onOpen }: { metric: RecoveryMetric; onOpen: () => void }) {
  const s = useMemo(() => sparkline(metric), [metric]);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${metric.name} ${metric.value} ${metric.unit}, ${metric.status}. Open detail`}
      className="fx-tile"
    >
      <span style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{metric.name}</span>
        <span className="fx-tile-st">
          <span className={cn("fx-dot", statusDot(metric))} aria-hidden="true" />
          {metric.status}
        </span>
      </span>
      <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span className="fx-large fx-num" style={{ fontSize: 38 }}>
          {metric.value}
        </span>
        {metric.unit && <span className="fx-cap">{metric.unit}</span>}
      </span>
      <span className="fx-micro">{metric.sub}</span>
      <svg viewBox="0 0 200 48" style={{ display: "block", width: "100%", height: "auto", marginTop: 6 }} aria-hidden="true">
        <rect x="0" y={s.bandY} width="200" height={s.bandH} rx="3" className="fx-band" />
        <path d={s.line} className="fx-sp-line" />
        <circle cx={s.lastX} cy={s.lastY} r="3" className="fx-sp-dot" />
      </svg>
    </button>
  );
}

function SheetBody({ metric, range, todayISO }: { metric: RecoveryMetric; range: RangeKey; todayISO: string }) {
  const series = useMemo(() => sheetSeries(metric, range, todayISO), [metric, range, todayISO]);
  const geo = useMemo(() => sheetGeometry(series), [series]);
  const n = series.values.length;
  const scrub = useScrub(n, 10 / 680);
  const i = scrub.index ?? geo.lastIdx;
  const v = series.values[i];
  const x = geo.xAt(i);
  const pt = geo.pts[i];
  const status = bandStatus(v, series.band);
  const text = `${series.labels[i]}: ${series.format(v)}${status ? `, ${status}` : ""}`;

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div className="fx-scrub" style={{ paddingTop: 48, touchAction: "none" }} {...scrub.surface}>
          {scrub.index !== null && (
            <ChartTip left={pctLeft(x, 680)}>
              <strong style={{ fontWeight: 600 }}>{series.labels[i]}</strong>
              <br />
              <span className="fx-num">{series.format(v)}</span>
              {status && <span style={{ color: "var(--fx-text-2)" }}> · {status}</span>}
            </ChartTip>
          )}
          <svg viewBox="0 0 680 220" style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }} role="img" aria-label={`${series.caption}. Use the slider to read values.`}>
            {geo.band && <rect x="0" y={geo.band.y} width="680" height={geo.band.h} rx="6" className="fx-band" />}
            <text x="672" y={geo.band ? geo.band.y + 15 : 16} textAnchor="end" className="fx-ax">
              {series.bandLabel}
            </text>
            {geo.area && <path d={geo.area} className="fx-area" />}
            <path d={geo.line} className="fx-line" style={{ strokeWidth: 2 }} />
            {scrub.index !== null && <line x1={x} y1="4" x2={x} y2="216" className="fx-hov" />}
            {pt && (
              <>
                <circle cx={pt[0]} cy={pt[1]} r="10" className="fx-halo" />
                <circle cx={pt[0]} cy={pt[1]} r="4.5" className="fx-cdot" />
              </>
            )}
          </svg>
          <ScrubInput count={n} value={i} onChange={scrub.onRangeChange} onBlur={scrub.clear} label="Scrub through the chart" valueText={text} />
        </div>
        <div className="fx-micro" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{series.start}</span>
          <span>{series.end}</span>
        </div>
      </div>
      <Stats stats={series.stats} />
    </>
  );
}

/** "Today" for metrics Garmin only reports as totals: sleep stages, time at each stress level. */
function BreakdownBody({ breakdown: b }: { breakdown: TodayBreakdown }) {
  const total = b.segments.reduce((t, s) => t + s.minutes, 0) || 1;
  const shown = b.segments.filter((s) => s.minutes > 0);
  const summary = shown.map((s) => `${s.label} ${minutesToHM(s.minutes)}`).join(", ");
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ fontSize: 14, fontWeight: 600 }}>{b.caption}</p>
        {b.window && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="fx-bd-track" style={{ height: 36, borderRadius: 10 }} role="img" aria-label={`Asleep from ${b.window.fromLabel} to ${b.window.toLabel}, within the last 24 hours`}>
              <div
                className="fx-bd-fill"
                style={{ position: "absolute", top: 0, bottom: 0, borderRadius: 10, opacity: 0.35, left: `${b.window.from * 100}%`, width: `${Math.max(1, (b.window.to - b.window.from) * 100)}%` }}
              />
              <span className="fx-bd-tag" style={b.window.from > 0.55 ? { right: `calc(${(1 - b.window.to) * 100}% + 8px)` } : { left: `calc(${b.window.from * 100}% + 8px)` }}>
                {b.window.fromLabel}–{b.window.toLabel}
              </span>
            </div>
            <div className="fx-micro" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{b.window.startLabel}</span>
              <span>{b.window.endLabel}</span>
            </div>
          </div>
        )}
        <div className="fx-bd-track" style={{ display: "flex", height: 12, borderRadius: 999, overflow: "hidden", gap: 2 }} role="img" aria-label={summary}>
          {shown.map((s) => (
            <div key={s.key} className="fx-bd-fill" style={{ width: `${(s.minutes / total) * 100}%`, opacity: Math.max(s.shade, 0.18) }} />
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px", fontSize: 13 }}>
          {b.segments.map((s) => (
            <span key={s.key} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span className="fx-bd-key" style={{ opacity: Math.max(s.shade, 0.18) }} aria-hidden="true" />
              <span>{s.label}</span>
              <span className="fx-num" style={{ color: "var(--fx-text-2)" }}>
                {minutesToHM(s.minutes)}
              </span>
            </span>
          ))}
        </div>
        {b.note && <p className="fx-cap">{b.note}</p>}
      </div>
      <Stats stats={b.stats} />
    </>
  );
}

function Stats({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <div className="fx-stats fx-rule" style={{ paddingTop: 18 }}>
      {stats.map((s) => (
        <div key={s.label} className="fx-stat" style={{ minWidth: 120 }}>
          <span className="fx-cap">{s.label}</span>
          <span className="fx-num" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.016em" }}>
            {s.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function TextBlock({ label, children, muted }: { label: string; children: string; muted?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <h3 style={{ fontSize: 14, fontWeight: 600 }}>{label}</h3>
      <p style={{ fontSize: 14, lineHeight: 1.5, color: muted ? "var(--fx-text-2)" : undefined }}>{children}</p>
    </div>
  );
}
