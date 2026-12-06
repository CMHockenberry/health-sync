// Curates the Ultrahuman daily_metrics payload into the small set of numbers worth analysing.
// Field paths below were verified against a real response (2026-07-09) from this account.
// Everything else Ultrahuman returns (graphs, deeplinks, badges...) is deliberately ignored.

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

export function curateDevice(entries) {
  const by = {}; for (const e of entries || []) if (e?.type && e.object) by[e.type] = e.object;
  const dev = {};
  const put = (k, v, d = 1) => { if (isNum(v)) dev[k] = round(v, d); };
  const s = by.sleep || {};
  put("sleep_score", s.sleep_score?.score, 0);
  put("sleep_hours", isNum(s.total_sleep?.minutes) ? s.total_sleep.minutes / 60 : undefined, 2);
  put("sleep_efficiency", s.sleep_efficiency?.percentage, 0);
  put("deep_sleep_min", s.deep_sleep?.minutes, 0);
  put("rem_sleep_min", s.rem_sleep?.minutes, 0);
  put("restorative_pct", s.restorative_sleep?.percentage, 0);
  put("toss_turns", s.tosses_and_turns?.count, 0);
  put("temp_dev", s.temperature_deviation?.celsius, 2);
  put("hrv", by.avg_sleep_hrv?.value ?? by.hrv?.avg, 0);
  put("resting_hr", by.sleep_rhr?.value ?? by.night_rhr?.avg, 0);
  put("recovery_index", by.recovery_index?.value, 0);
  put("movement_index", by.movement_index?.value, 0);
  put("steps", by.steps?.total, 0);
  put("active_min", by.active_minutes?.value, 0);
  return dev;
}

// Glucose stats computed from the raw readings (not the daily average Ultrahuman shows),
// so spikes, peak and overnight values are real. Falls back to Ultrahuman's own daily numbers
// if raw readings aren't present. Range defaults are configurable; 70-140 mg/dL is my assumption.
export function curateGlucose(entries, { low = 70, high = 140, tz } = {}) {
  const by = {}; for (const e of entries || []) if (e?.type && e.object) by[e.type] = e.object;
  const raw = (by.glucose?.values || []).filter((v) => isNum(v.value) && v.value > 0);
  const g = {};
  if (raw.length >= 12) { // need a meaningful number of readings (CGM gives ~every 5-15 min)
    const vals = raw.map((v) => v.value);
    const m = mean(vals);
    const sd = Math.sqrt(mean(vals.map((x) => (x - m) ** 2)));
    g.avg = round(m, 0); g.sd = round(sd, 1); g.cv = round((sd / m) * 100, 1);
    g.min = Math.min(...vals); g.max = Math.max(...vals);
    g.tir = round((vals.filter((x) => x >= low && x <= high).length / vals.length) * 100, 0);
    // spikes = separate episodes above `high` (a new episode needs a return to <= high first)
    let spikes = 0, above = false;
    for (const x of [...raw].sort((a, b) => a.timestamp - b.timestamp).map((v) => v.value)) { if (x > high && !above) { spikes++; above = true; } else if (x <= high) above = false; }
    g.spikes = spikes;
    const hourOf = (ts) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date(ts * 1000)));
    const night = raw.filter((v) => hourOf(v.timestamp) < 6).map((v) => v.value);
    if (night.length >= 6) g.overnight_avg = round(mean(night), 0);
    g.readings = raw.length;
  } else {
    if (isNum(by.average_glucose?.value)) g.avg = round(by.average_glucose.value, 0);
    if (isNum(by.glucose_variability?.value)) g.cv = round(by.glucose_variability.value, 1);
    if (isNum(by.time_in_target?.value)) g.tir = round(by.time_in_target.value, 0);
  }
  return g;
}
