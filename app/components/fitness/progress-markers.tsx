import { useMemo, useState } from "react";
import { Button } from "~/components/ui/button";
import { extent, pctLeft, scaleY, smoothPath, stepPath, type Pt } from "~/lib/fitness/chart";
import { addDays, formatMarker, parseISO, shortDate } from "~/lib/fitness/format";
import type { MarkerId, ProgressMarker } from "~/lib/fitness/types";
import { ProgressMarkersInfo } from "./section-info";
import { ChartTip, ScrubInput, SectionHead, Segmented, useScrub } from "./ui/primitives";

const W = 760;
const H = 180;
const PAD_Y = 22;

export function ProgressMarkers({
  markers,
  startDate,
  cssScheduled = false,
  onToggleCss,
}: {
  markers: ProgressMarker[];
  startDate: string;
  /** Phase 2: scheduling a CSS test from the empty state */
  cssScheduled?: boolean;
  onToggleCss?: () => void;
}) {
  const [id, setId] = useState<MarkerId>(markers[0].id);
  const marker = markers.find((m) => m.id === id) ?? markers[0];

  return (
    <section aria-labelledby="perf-h" className="fx-sec" style={{ marginTop: 112 }}>
      <SectionHead id="perf-h" title="Progress markers" info={<ProgressMarkersInfo />} sub="From Garmin, one value a week. Read the direction over a month or more.">
        <Segmented label="Marker" value={id} onChange={setId} options={markers.map((m) => ({ value: m.id, label: m.label }))} />
      </SectionHead>

      {marker.values && marker.values.length ? (
        <MarkerTrend key={marker.id} marker={marker} startDate={marker.startDate ?? startDate} />
      ) : (
        <div className="fx-rule" style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 620, paddingTop: 28 }}>
          <h3 className="fx-head">{marker.empty?.schedulable && cssScheduled ? "CSS test scheduled" : marker.empty?.title}</h3>
          <p className="fx-sub">{marker.empty?.text}</p>
          {marker.empty?.schedulable && onToggleCss && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, paddingTop: 6 }}>
              <Button type="button" className="fx-btn fx-btn-2 fx-btn-sm" onClick={onToggleCss}>
                {cssScheduled ? "Remove from plan" : "Add to next Friday"}
              </Button>
              <span role="status" className="fx-cap">
                {cssScheduled ? "In next week’s plan." : ""}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function MarkerTrend({ marker, startDate }: { marker: ProgressMarker; startDate: string }) {
  const values = useMemo(() => marker.values ?? [], [marker.values]);
  const n = values.length;
  const refYear = parseISO(startDate).getFullYear();

  const { pts, line, area } = useMemo(() => {
    const [min, max] = extent(values);
    const pad = (max - min) * 0.25 || 1;
    const lo = min - pad;
    const hi = max + pad;
    // Paces: lower is better, so flip the scale and improvement still reads as "up"
    const y = (v: number) => scaleY(marker.invert ? lo + hi - v : v, H, lo, hi, PAD_Y);
    const p: Pt[] = values.map((v, i) => [n === 1 ? W / 2 : 8 + ((W - 16) * i) / (n - 1), y(v)]);
    const l = marker.step ? stepPath(p) : smoothPath(p);
    return { pts: p, line: l, area: n > 1 ? `${l} L${W - 8} ${H - PAD_Y} L8 ${H - PAD_Y} Z` : "" };
  }, [values, marker.invert, marker.step, n]);

  const scrub = useScrub(n, 8 / W);
  const i = scrub.index ?? n - 1;
  const week = `Week of ${shortDate(addDays(startDate, 7 * i), refYear)}`;
  const valueText = formatMarker(values[i], marker.format ?? "vo2");

  return (
    <div className="fx-rule" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "32px 56px", paddingTop: 28 }}>
      <div style={{ flex: "1 1 240px", maxWidth: 320, display: "flex", flexDirection: "column", gap: 10, paddingBottom: 24 }}>
        <span style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8 }}>
          <span className="fx-large fx-num" style={{ fontSize: 56 }}>
            {marker.value}
          </span>
          <span className="fx-sub">{marker.unit}</span>
        </span>
        {marker.change && <span className="fx-tag fx-tag-ok">{marker.change}</span>}
        {marker.note && <p className="fx-sub">{marker.note}</p>}
      </div>
      <div className="fx-scrub" style={{ flex: "3 1 520px", minWidth: 0, paddingTop: 48 }} {...scrub.surface}>
        {scrub.index !== null && (
          <ChartTip left={pctLeft(pts[i][0], W)}>
            <strong style={{ fontWeight: 600 }}>{week}</strong>
            <br />
            <span className="fx-num">{valueText}</span>
          </ChartTip>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }} role="img" aria-label={`${marker.label}, one value a week: ${marker.change ?? marker.value}`}>
          <line x1="8" y1={H - PAD_Y} x2={W - 8} y2={H - PAD_Y} className="fx-grid" />
          {area && <path d={area} className="fx-area" />}
          <path d={line} className="fx-line" />
          {(scrub.index !== null || n === 1) && (
            <>
              {scrub.index !== null && <line x1={pts[i][0]} y1="6" x2={pts[i][0]} y2={H - PAD_Y} className="fx-hov" />}
              <circle cx={pts[i][0]} cy={pts[i][1]} r="9" className="fx-halo" />
              <circle cx={pts[i][0]} cy={pts[i][1]} r="4" className="fx-cdot" />
            </>
          )}
          <text x="8" y={H - 4} className="fx-ax">
            {shortDate(parseISO(startDate), refYear).split(" ")[1]}
          </text>
          <text x={W - 8} y={H - 4} textAnchor="end" className="fx-ax">
            Now
          </text>
        </svg>
        <ScrubInput count={n} value={i} onChange={scrub.onRangeChange} onBlur={scrub.clear} label="Scrub marker by week" valueText={`${week}: ${valueText}`} />
      </div>
    </div>
  );
}
