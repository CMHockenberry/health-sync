// Converts the legacy single "entries" array into per-day records. Pure function — used by the API
// (dry-run first) and tested against fixtures. Old data had no "check-in", so legacy days are marked
// checkedIn:false: they feed trends and the doctor summary, but not symptom correlations
// (we can't tell "no symptom" from "didn't log").
import { emptyDay } from "./model.js";
import { nutritionKey, sumNutrition } from "./nutrition.js";

const DEVICE_MAP = {
  sleep_sleep_score_score: ["sleep_score", 1], sleep_total_sleep_minutes: ["sleep_hours", 1 / 60], sleep_sleep_efficiency_percentage: ["sleep_efficiency", 1],
  sleep_deep_sleep_minutes: ["deep_sleep_min", 1], sleep_rem_sleep_minutes: ["rem_sleep_min", 1], sleep_restorative_sleep_percentage: ["restorative_pct", 1],
  sleep_tosses_and_turns_count: ["toss_turns", 1], sleep_temperature_deviation_celsius: ["temp_dev", 1],
  avg_sleep_hrv_value: ["hrv", 1], night_rhr_avg: ["resting_hr", 1], sleep_rhr_value: ["resting_hr", 1], recovery_index_value: ["recovery_index", 1],
  movement_index_value: ["movement_index", 1], steps_total: ["steps", 1], active_minutes_value: ["active_min", 1],
};
const GLUCOSE_MAP = { average_glucose_value: "avg", glucose_variability_value: "cv", time_in_target_value: "tir" };
const WEATHER_MAP = { temp_c: "temp", humidity_pct: "humidity", pressure_hpa: "pressure" };
const LIBRE_MAP = { glucose_avg: "avg", glucose_min: "min", glucose_max: "max", glucose_stdev: "sd", glucose_time_in_range_pct: "tir", glucose_spikes_over_140: "spikes" };

const clean = (s) => String(s || "").replace(/\s*\(supplement\)\s*$/i, "").trim();
const sev = (v) => { const n = Number(v); if (!Number.isFinite(n)) return 1; if (n <= 3) return n <= 0 ? 0 : 1; return n <= 6 ? 2 : 3; }; // legacy 1-10 -> 0-3
const five = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(5, Math.max(1, Math.ceil(n / 2))) : undefined; }; // legacy 1-10 -> 1-5

export function migrateEntries(entries) {
  const days = new Map(); const report = { entries: entries.length, used: 0, duplicates: 0, droppedContextTags: 0, unmappedMetrics: {}, byType: {} };
  const get = (date) => { if (!days.has(date)) days.set(date, emptyDay(date)); return days.get(date); };
  const nutritionRows = [];
  const seen = new Set();

  for (const e of entries) {
    if (!e?.date || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
    report.byType[e.type] = (report.byType[e.type] || 0) + 1;
    const d = get(e.date); const name = clean(e.name);
    switch (e.type) {
      case "symptom":
        if (e.notes === "context tag") { report.droppedContextTags++; d.events.push({ type: "context", name }); break; }
        d.symptoms[name] = Math.max(d.symptoms[name] ?? 0, sev(e.value)); report.used++; break;
      case "medication": {
        if (d.meds[name]) { report.duplicates++; break; } // double-logged item collapses to one "taken"
        d.meds[name] = { taken: true }; report.used++; break;
      }
      case "mood": {
        const k = /stress/i.test(name) ? "stress" : /energy/i.test(name) ? "energy" : "mood"; const v = five(e.value);
        if (v != null) { d.mood[k] = d.mood[k] != null ? Math.round((d.mood[k] + v) / 2) : v; report.used++; } break;
      }
      case "habit": case "breathwork": {
        const v = Number(e.value); d.habits[name] = (d.habits[name] || 0) + (Number.isFinite(v) ? v : 1); report.used++; break;
      }
      case "food": {
        for (const t of e.tags || []) if (!d.food.tags.includes(t)) d.food.tags.push(t);
        d.events.push({ type: "food", name }); report.used++; break;
      }
      case "trigger": if (!d.food.tags.includes(name)) d.food.tags.push(name); report.used++; break;
      case "reproductive": d.repro[name] = Math.max(d.repro[name] ?? 0, sev(e.value)); report.used++; break;
      case "metric": {
        const src = String(e.notes || "").replace("source: ", ""); const v = Number(e.value); if (!Number.isFinite(v)) break;
        if (src === "ultrahuman" && DEVICE_MAP[e.name]) { const [k, mul] = DEVICE_MAP[e.name]; d.device[k] = Math.round(v * mul * 100) / 100; report.used++; }
        else if (src === "ultrahuman" && e.name === "glucose_avg") { d.glucose.avg = v; d.__rawAvg = true; report.used++; } // average of the raw readings wins
        else if (src === "ultrahuman" && GLUCOSE_MAP[e.name]) { if (!(GLUCOSE_MAP[e.name] === "avg" && d.__rawAvg)) d.glucose[GLUCOSE_MAP[e.name]] = v; report.used++; }
        else if (src === "libre" && LIBRE_MAP[e.name]) { d.glucose[LIBRE_MAP[e.name]] = v; report.used++; }
        else if (src === "open-meteo" && WEATHER_MAP[e.name]) { d.weather[WEATHER_MAP[e.name]] = v; report.used++; }
        else if (src === "apple_health" && nutritionKey(e.name)) { nutritionRows.push({ date: e.date, metric: e.name, value: v }); report.used++; }
        else report.unmappedMetrics[e.name] = (report.unmappedMetrics[e.name] || 0) + 1;
        break;
      }
      default: break;
    }
  }
  const sums = sumNutrition(nutritionRows);
  for (const [date, n] of Object.entries(sums)) get(date).nutrition = n;
  for (const d of days.values()) delete d.__rawAvg;
  report.days = days.size;
  return { days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), report };
}
