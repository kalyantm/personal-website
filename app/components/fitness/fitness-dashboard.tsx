import { cn } from "~/lib/utils";
import type { DashboardData } from "~/lib/fitness/types";
import { DashboardHeader } from "./dashboard-header";
import { FitnessForm } from "./fitness-form";
import { FuelToday } from "./fuel-today";
import { ProgressMarkers } from "./progress-markers";
import { Recovery } from "./recovery";
import { RunBuild } from "./run-build";
import { FitnessFormInfo, RunBuildInfo } from "./section-info";
import { ThisWeek } from "./this-week";
import { FxThemeContext } from "./ui/info-tip";

/**
 * Phase 1: present what Garmin knows, in this order:
 * Today (with the week figure) → This week → Progress markers → Recovery → Run build + Fuel → Fitness and form.
 * Today's call (todays-call.tsx) and the week planner (week-planner.tsx) return in phase 2.
 */
export function FitnessDashboard({ data, theme = "dark" }: { data: DashboardData; theme?: "dark" | "light" }) {
  const themeClass = theme === "light" ? "fx-light" : "fx-dark";

  // Real running this week from Garmin, against the weekly target.
  const thisWeek = {
    plan: data.week.targets.run.amount,
    done: data.week.activities.filter((a) => a.kind === "run").reduce((a, x) => a + (x.distanceKm ?? 0), 0),
  };

  return (
    <FxThemeContext.Provider value={themeClass}>
      <div className={cn("fx fx-page", themeClass)}>
        <main className="fx-wrap">
          <DashboardHeader
            dateLabel={data.todayLabel}
            race={data.block.race}
            daysToRace={data.block.daysToRace}
            syncedAt={data.syncedAt}
            watchSyncedAt={data.watchSyncedAt}
            source={data.source}
            syncStatus={data.syncStatus}
            week={data.week}
          />

          <ThisWeek week={data.week} />

          <ProgressMarkers markers={data.markers} startDate={data.markersStart} />

          <Recovery metrics={data.recovery} todayISO={data.today} themeClass={themeClass} />

          <div className="fx-split" style={{ marginTop: 104 }}>
            <RunBuild run={data.run} thisWeek={thisWeek} hrv7={data.recoveryContext.hrv7} hrvBand={data.recoveryContext.hrvBand} info={<RunBuildInfo />} />
            <FuelToday fuel={data.fuel} daysToRace={data.block.daysToRace} />
          </div>

          <FitnessForm load={data.load} info={<FitnessFormInfo />} />

          <footer className="fx-rule" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px 24px", marginTop: 96, paddingTop: 20 }}>
            <span className="fx-micro">thisisktm.com/fitness</span>
            <span className="fx-micro">Garmin Personal API, pulled fresh on every visit.</span>
          </footer>
        </main>
      </div>
    </FxThemeContext.Provider>
  );
}
