import { useMemo, useState } from "react";
import { cn } from "~/lib/utils";
import { mmss, sessionDay, shortDuration } from "~/lib/fitness/format";
import type { ActivityKind, Discipline, WeekActivity, WeekData } from "~/lib/fitness/types";
import { ThisWeekInfo } from "./section-info";
import { SectionHead } from "./ui/primitives";

/**
 * Phase 1 week view: what actually happened this week, from Garmin activities,
 * measured against fixed weekly targets. No planned or future sessions.
 */

type Tab = "all" | Discipline;

const DISCIPLINES: { id: Discipline; name: string }[] = [
  { id: "run", name: "Run" },
  { id: "bike", name: "Bike" },
  { id: "swim", name: "Swim" },
  { id: "gym", name: "Strength" },
];

const KIND_NAME: Record<ActivityKind, string> = { run: "Run", bike: "Bike", swim: "Swim", gym: "Strength", other: "Other" };

interface Progress {
  discipline: Discipline;
  name: string;
  done: number;
  target: number;
  unit: "km" | "sessions";
  /** Width of each activity's segment, as a share of the bar (0–100) */
  segments: { id: string; width: number }[];
  pct: number | null;
  count: number;
  minutes: number;
}

function progressFor(week: WeekData): Progress[] {
  return DISCIPLINES.map(({ id, name }) => {
    const { amount: target, unit } = week.targets[id];
    const acts = week.activities.filter((a) => a.kind === id);
    const amountOf = (a: WeekActivity) => (unit === "sessions" ? 1 : a.distanceKm ?? 0);
    const done = acts.reduce((s, a) => s + amountOf(a), 0);
    // Past the target, segments share the full bar
    const scale = Math.max(target, done) || 1;
    return {
      discipline: id,
      name,
      done,
      target,
      unit,
      segments: acts.map((a) => ({ id: a.id, width: (amountOf(a) / scale) * 100 })),
      pct: target ? Math.round((done / target) * 100) : null,
      count: acts.length,
      minutes: acts.reduce((s, a) => s + a.durationMin, 0),
    };
  });
}

const fmtAmount = (v: number, unit: "km" | "sessions") => (unit === "km" ? `${v.toFixed(1)} km` : `${v} ${v === 1 ? "session" : "sessions"}`);

export function ThisWeek({ week }: { week: WeekData }) {
  const [tab, setTab] = useState<Tab>("all");
  const progress = useMemo(() => progressFor(week), [week]);
  const dayLabels = Array.from({ length: 7 }, (_, i) => sessionDay(week.start, i));
  const totalMin = week.activities.reduce((s, a) => s + a.durationMin, 0);
  const one = tab === "all" ? null : progress.find((p) => p.discipline === tab);
  // Clicking the open discipline again goes back to All
  const pick = (t: Tab) => setTab((cur) => (cur === t && t !== "all" ? "all" : t));

  return (
    <section aria-labelledby="week-h" className="fx-sec" style={{ marginTop: 104 }}>
      <SectionHead id="week-h" title={week.title} info={<ThisWeekInfo />} sub={week.sub} />

      <div style={{ display: "flex", flexDirection: "column" }}>
        {/* Discipline tabs that carry their own progress */}
        <div role="group" aria-label="Show activities for" className="fx-discs">
          <button
            type="button"
            className="fx-disc"
            aria-pressed={tab === "all"}
            aria-label={`All activities: ${week.activities.length}, ${shortDuration(totalMin)}. Show every activity`}
            onClick={() => pick("all")}
          >
            <span style={{ display: "flex", width: "100%", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>All</span>
              <span className="fx-num" style={{ fontSize: 13, fontWeight: 600 }}>
                {shortDuration(totalMin)}
              </span>
            </span>
            <span className="fx-pbar" aria-hidden="true">
              {totalMin > 0 &&
                [...week.activities]
                  .sort((a, b) => a.day - b.day)
                  .map((a) => (
                    <span key={a.id} className={cn("fx-pseg", `fx-bg-${a.kind}`)} style={{ width: `${(a.durationMin / totalMin) * 100}%` }} />
                  ))}
            </span>
            <span className="fx-cap fx-num">
              {week.activities.length} {week.activities.length === 1 ? "activity" : "activities"}
            </span>
          </button>
          {progress.map((p) => (
            <DisciplineTab key={p.discipline} p={p} pressed={tab === p.discipline} onPick={() => pick(p.discipline)} />
          ))}
        </div>

        <p className="fx-micro" style={{ padding: "12px 0 4px" }}>
          {one
            ? `${one.name}: ${one.count} ${one.count === 1 ? "activity" : "activities"} · ${shortDuration(one.minutes)} in total${one.target ? "" : " · no target yet"}`
            : "Every activity recorded on Garmin since Monday, sized by time. Select a discipline to filter the week."}
        </p>

        {/* Week board: scrolls sideways on small screens */}
        <div style={{ overflowX: "auto" }}>
          <div className="fx-board">
            {dayLabels.map((label, day) => {
              const list = week.activities.filter((a) => a.day === day && (tab === "all" || a.kind === tab));
              const [weekday, date] = label.split(" ");
              const future = day > week.todayIndex;
              return (
                <div key={label} className="fx-day">
                  <div className="fx-dayh" data-today={day === week.todayIndex ? "true" : undefined}>
                    <span className="fx-dayh-d">{weekday}</span>
                    <span className="fx-dayh-n fx-num">{date}</span>
                  </div>
                  {list.map((a) => (
                    <ActivityRow key={a.id} activity={a} dayLabel={label} />
                  ))}
                  {list.length === 0 && !future && (
                    <p className="fx-micro" style={{ padding: 10, fontSize: 13 }}>
                      {day === week.todayIndex ? "Nothing yet" : "Rest"}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function DisciplineTab({ p, pressed, onPick }: { p: Progress; pressed: boolean; onPick: () => void }) {
  const value = p.target ? (p.unit === "km" ? `${p.done.toFixed(1)} / ${p.target} km` : `${p.done} / ${p.target}`) : p.count ? fmtAmount(p.done, p.unit) : "Not started";
  const aria = p.target ? `${p.name}: ${fmtAmount(p.done, p.unit)} of ${fmtAmount(p.target, p.unit)}` : `${p.name}: no target yet`;
  return (
    <button
      type="button"
      className="fx-disc"
      aria-pressed={pressed}
      aria-label={`${aria}. ${pressed ? "Show every activity" : `Show only ${p.name.toLowerCase()}`}`}
      onClick={onPick}
    >
      <span style={{ display: "flex", width: "100%", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
          <span className={cn("fx-dot", `fx-bg-${p.discipline}`)} aria-hidden="true" />
          {p.name}
        </span>
        <span className="fx-num" style={{ fontSize: 13, fontWeight: 600 }}>
          {p.pct === null ? "—" : `${p.pct}%`}
        </span>
      </span>
      <span className="fx-pbar" aria-hidden="true">
        {p.segments.map((seg) => (
          <span key={seg.id} className={cn("fx-pseg", `fx-bg-${p.discipline}`)} style={{ width: `${seg.width}%` }} />
        ))}
        {p.target > 0 && p.done < p.target && <span className={cn("fx-pseg", `fx-bg-${p.discipline}`)} data-state="todo" style={{ flex: 1 }} />}
      </span>
      <span className="fx-cap fx-num">{value}</span>
    </button>
  );
}

function ActivityRow({ activity: a, dayLabel }: { activity: WeekActivity; dayLabel: string }) {
  const amount = a.distanceKm ? `${a.distanceKm.toFixed(1)} km · ${shortDuration(a.durationMin)}` : shortDuration(a.durationMin);
  const detail = [a.paceSecPerKm ? `${mmss(a.paceSecPerKm)} /km` : null, a.speedKmh ? `${a.speedKmh.toFixed(1)} km/h` : null, a.avgHr ? `${a.avgHr} bpm` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="fx-act" role="group" aria-label={`${dayLabel}: ${a.title}, ${amount}`}>
      <span style={{ display: "flex", width: "100%", alignItems: "flex-start", gap: 8 }}>
        <span className={cn("fx-dot", `fx-bg-${a.kind}`)} style={{ marginTop: 6 }} aria-hidden="true" />
        <span className="fx-sess-t">{a.title}</span>
      </span>
      <span className="fx-cap fx-num" style={{ paddingLeft: 16 }}>
        {amount}
      </span>
      {detail && (
        <span className="fx-micro fx-num" style={{ paddingLeft: 16 }}>
          {detail}
        </span>
      )}
      <span className="fx-act-meta">
        <span>{KIND_NAME[a.kind]}</span>
        <span className="fx-num">{a.time}</span>
      </span>
    </div>
  );
}
