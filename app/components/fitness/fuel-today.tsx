import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "~/components/ui/button";
import { RACE } from "~/lib/fitness/race";
import type { DashboardData } from "~/lib/fitness/types";
import { FuelInfo } from "./section-info";
import { SectionHead, Segmented } from "./ui/primitives";

type Load = "light" | "mod" | "high" | "vhigh";

const LOADS: { value: Load; label: string; gPerKg: [number, number]; note: string; during: string }[] = [
  { value: "light", label: "Light", gPerKg: [3, 5], note: "Under 1 h, easy", during: "Under about 75 minutes, water is enough." },
  { value: "mod", label: "Moderate", gPerKg: [5, 7], note: "About 1 h of training", during: "Under about 75 minutes, water is enough. Going longer: 30–60 g carbs per hour." },
  { value: "high", label: "High", gPerKg: [6, 10], note: "1–3 h of training", during: "1–2.5 hours: 30–60 g carbs per hour, plus fluid to thirst." },
  { value: "vhigh", label: "Very high", gPerKg: [8, 12], note: "4 h+ of training", during: "2.5 hours+: up to 90 g carbs per hour from glucose + fructose. A trained gut can go higher." },
];

const PROTEIN_G_PER_KG = 1.8;

const loadForMinutes = (min: number): Load => (min < 45 ? "light" : min < 90 ? "mod" : min < 210 ? "high" : "vhigh");

const fmtDay = (iso: string, offset = 0) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d);
};

export function FuelToday({ fuel, daysToRace }: { fuel: DashboardData["fuel"]; daysToRace: number }) {
  const reduce = useReducedMotion();
  const { weightKg, eaten } = fuel;
  const minutes = fuel.trainingMinutesToday ?? 0;
  const [load, setLoad] = useState<Load>(() => loadForMinutes(minutes));
  const [preview, setPreview] = useState(false);
  const l = LOADS.find((x) => x.value === load)!;
  const carbLo = Math.round(weightKg * l.gPerKg[0]);
  const carbHi = Math.round(weightKg * l.gPerKg[1]);
  const protein = Math.round(weightKg * PROTEIN_G_PER_KG);
  const showEaten = preview && eaten;
  const carbsLeft = eaten ? Math.max(0, carbLo - eaten.carbs) : 0;
  const proteinLeft = eaten ? Math.max(0, protein - eaten.protein) : 0;

  return (
    <section aria-labelledby="fuel-h" className="fx-split-b">
      <SectionHead
        id="fuel-h"
        title="Fuel today"
        info={<FuelInfo />}
        sub={
          <span className="fx-num">
            Targets at {weightKg} kg{fuel.weightSource ? ` · ${fuel.weightSource}` : ""}
          </span>
        }
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Segmented label="Training load today" value={load} onChange={setLoad} options={LOADS} className="fx-self-start" />
        <span className="fx-micro">
          {minutes > 0 ? `Preselected from today’s ${minutes} min of training on Garmin.` : "No training recorded today yet, so it starts at Light."}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 24 }}>
        <div className="fx-stat" style={{ gap: 6 }}>
          <span className="fx-cap">
            Carbs · {l.gPerKg[0]}–{l.gPerKg[1]} g/kg
          </span>
          <span className="fx-large fx-num" style={{ fontSize: "clamp(26px, 5.4vw, 34px)", whiteSpace: "nowrap" }}>
            {carbLo}–{carbHi} g
          </span>
          <span className="fx-micro">{l.note}</span>
        </div>
        <div className="fx-stat" style={{ gap: 6 }}>
          <span className="fx-cap">Protein · {PROTEIN_G_PER_KG} g/kg</span>
          <span className="fx-large fx-num" style={{ fontSize: "clamp(26px, 5.4vw, 34px)", whiteSpace: "nowrap" }}>
            {protein} g
          </span>
          <span className="fx-micro fx-num">4 feeds of about {Math.round(protein / 4)} g</span>
        </div>
      </div>

      <div className="fx-rule" style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 20 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600 }}>Eaten so far</h3>
          {eaten && (
            <Button type="button" className="fx-btn fx-btn-2 fx-btn-sm" aria-pressed={preview} onClick={() => setPreview((p) => !p)}>
              {preview ? "Hide preview" : "Preview with Cal AI"}
            </Button>
          )}
        </div>
        <AnimatePresence exitBeforeEnter initial={false}>
          {showEaten && eaten ? (
            <motion.div
              key="eaten"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              <Meter
                label="Carbs"
                value={`${eaten.carbs} of ${carbLo}–${carbHi} g`}
                fill={Math.min(1, eaten.carbs / carbHi)}
                marker={(carbLo / carbHi) * 100}
                aria={`Carbs eaten ${eaten.carbs} g, target ${carbLo} to ${carbHi} g`}
              />
              <Meter label="Protein" value={`${eaten.protein} of ${protein} g`} fill={Math.min(1, eaten.protein / protein)} aria={`Protein eaten ${eaten.protein} g of ${protein} g`} />
              <p style={{ fontSize: 15, lineHeight: 1.45 }}>
                {carbsLeft || proteinLeft ? `Still to go today: about ${carbsLeft} g carbs and ${proteinLeft} g protein.` : "You’ve hit today’s targets."}
              </p>
            </motion.div>
          ) : (
            <motion.p key="hint" className="fx-cap" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              Not connected yet. In phase 2, meals logged in Cal AI flow in through Apple Health, and the targets above turn into “eat this much more today”.
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="fx-rule" style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600 }}>During the session</h3>
        <p style={{ fontSize: 15, lineHeight: 1.45 }}>{l.during}</p>
      </div>

      {daysToRace >= 0 && <RaceFuelNote weightKg={weightKg} />}
    </section>
  );
}

function RaceFuelNote({ weightKg }: { weightKg: number }) {
  return (
    <div className="fx-rule" style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 20 }}>
      <h3 style={{ fontSize: 15, fontWeight: 600 }}>
        {RACE.name} · {fmtDay(RACE.date)}
      </h3>
      <p className="fx-cap">
        Carbs at 7–10 g/kg on {fmtDay(RACE.date, -1)} ({Math.round(weightKg * 7)}–{Math.round(weightKg * 10)} g), then 1–4 g/kg in the 1–4 hours before your wave.
        Under-fuelling raises bone-stress risk, so don’t diet into a build.
      </p>
    </div>
  );
}

/** Thin meter. The fill animates with transform only. */
function Meter({ label, value, fill, marker, aria }: { label: string; value: string; fill: number; marker?: number; aria: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
        <span>{label}</span>
        <span className="fx-num" style={{ color: "var(--fx-text-2)" }}>
          {value}
        </span>
      </div>
      <div className="fx-meter" role="img" aria-label={aria}>
        <div className="fx-meter-fill" style={{ transform: `scaleX(${fill})` }} />
        {marker !== undefined && <div className="fx-meter-mark" style={{ left: `${marker}%` }} />}
      </div>
    </div>
  );
}
