// Day-record data model shared by the app, API tests and the analysis engine.
//
// One record per calendar day (key "day:YYYY-MM-DD"). Each writer owns its own
// section so they can never overwrite each other:
//   app      -> checkedIn, symptoms, mood, habits, food, meds, repro, events
//   device   -> Ultrahuman numbers (sleep, hrv, steps...)       (autosync)
//   glucose  -> stats computed from raw CGM readings            (autosync)
//   nutrition-> summed food totals                              (Apple Health ingest)
//   weather  -> daily weather                                   (app or autosync)
//
// "checkedIn: true" means the 60-second check-in was completed for that day, so
// anything the check-in ASKED about and that isn't listed is a real zero (no brain fog,
// no dairy, ...). The check-in stores what it asked in day.asked, so adding a new symptom
// to your library later never rewrites the past into fake zeros. Without a check-in,
// absence just means "unknown" and is never treated as zero.

export const SYMPTOM_SCALE = ["None", "Mild", "Moderate", "Severe"]; // 0..3

export function pad2(n) { return String(n).padStart(2, "0"); }

export function dateStr(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; // LOCAL date, never toISOString
}

export function shiftDate(s, days) {
  const [y, m, d] = s.split("-").map(Number);
  return dateStr(new Date(y, m - 1, d + days));
}

export function emptyDay(date) {
  return { date, checkedIn: false, asked: {}, symptoms: {}, mood: {}, habits: {}, food: { tags: [] }, meds: {}, repro: {}, events: [], device: {}, glucose: {}, nutrition: {}, weather: {}, place: {} };
}

const num = (v) => typeof v === "number" && Number.isFinite(v);

// Flatten a day into { "section.name": number }. Missing = key absent.
export function dayFeatures(day, { knownSymptoms = [], knownHabits = [], knownFoodTags = [], knownMeds = [] } = {}) {
  const f = {};
  const done = !!day.checkedIn;
  const a = day.asked || {};
  knownSymptoms = a.symptoms ?? knownSymptoms; knownHabits = a.habits ?? knownHabits; knownFoodTags = a.foodTags ?? knownFoodTags; knownMeds = a.meds ?? knownMeds;

  for (const [k, v] of Object.entries(day.symptoms || {})) if (num(v)) f[`symptom.${k}`] = v;
  if (done) for (const k of knownSymptoms) if (!(`symptom.${k}` in f)) f[`symptom.${k}`] = 0;

  if (done) f["load.symptoms"] = Object.entries(f).filter(([k]) => k.startsWith("symptom.")).reduce((a, [, v]) => a + v, 0); // overall symptom load that day
  for (const k of ["mood", "energy", "stress"]) if (num(day.mood?.[k])) f[`mood.${k}`] = day.mood[k];

  for (const [k, v] of Object.entries(day.habits || {})) if (num(v)) f[`habit.${k}`] = v;
  if (done) for (const k of knownHabits) if (!(`habit.${k}` in f)) f[`habit.${k}`] = 0;

  const tags = day.food?.tags || [];
  for (const t of tags) f[`food.${t}`] = 1;
  if (done) for (const t of knownFoodTags) if (!(`food.${t}` in f)) f[`food.${t}`] = 0;

  for (const [k, v] of Object.entries(day.meds || {})) f[`med.${k}`] = v?.taken ? 1 : 0;
  if (done) for (const k of knownMeds) if (!(`med.${k}` in f)) f[`med.${k}`] = 0;

  for (const [k, v] of Object.entries(day.repro || {})) if (num(v)) f[`cycle.${k}`] = v;
  for (const sec of ["device", "glucose", "nutrition", "weather"]) {
    for (const [k, v] of Object.entries(day[sec] || {})) if (num(v)) f[`${sec}.${k}`] = v;
  }
  return f;
}

// Days where the check-in was completed — the only days where "no symptom" is trustworthy.
export function checkedInDays(days) { return days.filter((d) => d.checkedIn); }
