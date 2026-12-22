import { useRevalidator } from "@remix-run/react";
import { sessionDay, shortDuration } from "~/lib/fitness/format";
import type { WeekData } from "~/lib/fitness/types";
import { WeekFigure, type FigureDay } from "./week-figure";

/** Turn this week's Garmin activities into the figure's seven days. */
function figureDays(week: WeekData): FigureDay[] {
  return Array.from({ length: 7 }, (_, day) => {
    const acts = week.activities.filter((a) => a.day === day);
    const minutes = acts.reduce((s, a) => s + a.durationMin, 0);
    const name = sessionDay(week.start, day);
    const isToday = day === week.todayIndex;
    const future = day > week.todayIndex;
    const title = `${name}${isToday ? " · today" : ""}`;
    const detail = future
      ? "Still to come"
      : acts.length
        ? `${acts.map((a) => a.title).join(" + ")} · ${shortDuration(minutes)}`
        : isToday
          ? "Nothing recorded yet"
          : "Rest day";
    return { minutes, title, detail, future };
  });
}

/**
 * Hero: today's date, the race countdown, the Garmin sync control, and the
 * week figure. Phase 2 adds today's call here.
 */
export function DashboardHeader({
  dateLabel,
  race,
  daysToRace,
  syncedAt,
  watchSyncedAt,
  source = "garmin",
  syncStatus,
  week,
}: {
  dateLabel: string;
  race: string;
  daysToRace: number;
  syncedAt: string;
  watchSyncedAt?: string;
  source?: "garmin" | "sample";
  syncStatus?: { state: "fresh" | "stale"; reason?: string };
  week: WeekData;
}) {
  const revalidator = useRevalidator();
  const syncing = revalidator.state === "loading";
  const stale = syncStatus?.state === "stale" || source !== "garmin";

  const days = figureDays(week);
  const doneMinutes = days.filter((d) => !d.future).reduce((s, d) => s + d.minutes, 0);
  const count = week.activities.length;
  const raceLine = daysToRace > 0 ? `${race} in ${daysToRace === 1 ? "1 day" : `${daysToRace} days`}` : daysToRace === 0 ? `${race} is today` : `${race} done`;
  const figureLabel = `Minutes trained this week, one solid per day: ${days
    .map((d, i) => `${sessionDay(week.start, i).split(" ")[0]} ${d.future ? "to come" : d.minutes ? shortDuration(d.minutes) : "rest"}`)
    .join(", ")}. Every activity is listed in This week below.`;

  return (
    <section aria-labelledby="today-h" className="fx-hero">
      <div className="fx-hero-main fx-enter">
        <p className="fx-head">Today</p>
        <h1 id="today-h" className="fx-display" style={{ fontSize: "clamp(40px, 5.2vw, 68px)", maxWidth: "12ch" }}>
          {dateLabel}
        </h1>
        <p className="fx-lead" style={{ color: "var(--fx-text)" }}>
          {raceLine}
        </p>
        <p className="fx-sub">
          {count
            ? `This week so far: ${count} ${count === 1 ? "activity" : "activities"}, ${shortDuration(doneMinutes)} in total.`
            : "Nothing recorded this week yet."}
        </p>
        <button
          type="button"
          className="fx-sync"
          data-stale={stale && !syncing ? "true" : undefined}
          onClick={() => revalidator.revalidate()}
          disabled={syncing}
          aria-live="polite"
          title={watchSyncedAt ? `Latest data from your watch: ${watchSyncedAt}. Click to sync again.` : "Click to sync again"}
        >
          <SyncIcon spinning={syncing} />
          <span className="fx-num">
            {syncing
              ? "Syncing with Garmin…"
              : source !== "garmin"
                ? "Garmin not reachable · sample data"
                : stale
                  ? `${syncStatus?.reason ?? "Couldn’t reach Garmin"} · showing ${syncedAt}`
                  : `Synced from Garmin ${syncedAt}`}
          </span>
        </button>
      </div>

      <WeekFigure days={days} todayIndex={week.todayIndex} label={figureLabel} />
    </section>
  );
}

function SyncIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={spinning ? "fx-spin" : undefined}
      style={{ flex: "none" }}
    >
      <path d="M20 12a8 8 0 0 1-13.66 5.66L4 15.3" />
      <path d="M4 12a8 8 0 0 1 13.66-5.66L20 8.7" />
      <path d="M20 4v4.7h-4.7" />
      <path d="M4 20v-4.7h4.7" />
    </svg>
  );
}
