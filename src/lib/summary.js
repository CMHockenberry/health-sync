// Plain-numbers summaries: the weekly doctor summary and the compact digest used by the Sunday check-in.
import { dayFeatures, shiftDate } from "./model.js";
import { computeInsights, label } from "./analysis.js";

const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

export function windowDays(days, endDate, n) {
  const start = shiftDate(endDate, -(n - 1));
  return days.filter((d) => d.date >= start && d.date <= endDate).sort((a, b) => a.date.localeCompare(b.date));
}

export function doctorSummary(days, endDate, n = 7, vocab = {}) {
  const win = windowDays(days, endDate, n);
  const checked = win.filter((d) => d.checkedIn);
  const feats = win.map((d) => ({ d, f: dayFeatures(d, vocab) }));
  const col = (key, onlyChecked = false) => feats.filter(({ d, f }) => key in f && (!onlyChecked || d.checkedIn)).map(({ f }) => f[key]);

  const symptomKeys = new Set();
  feats.forEach(({ f }) => Object.keys(f).forEach((k) => k.startsWith("symptom.") && symptomKeys.add(k)));
  const symptoms = [...symptomKeys].map((k) => {
    const vals = col(k, true);
    const present = vals.filter((v) => v > 0);
    return { name: label(k), daysWith: present.length, daysChecked: vals.length, avgWhenPresent: r1(avg(present)), worst: vals.length ? Math.max(...vals) : 0 };
  }).filter((s) => s.daysWith > 0).sort((a, b) => b.daysWith - a.daysWith || b.worst - a.worst);

  const medKeys = new Set();
  feats.forEach(({ f }) => Object.keys(f).forEach((k) => k.startsWith("med.") && medKeys.add(k)));
  const meds = [...medKeys].map((k) => { const v = col(k, true); return { name: label(k).replace(/^taking /, ""), taken: v.filter(Boolean).length, daysChecked: v.length }; });

  const m = (k) => r1(avg(col(k)));
  return {
    window: { from: shiftDate(endDate, -(n - 1)), to: endDate, days: n, daysWithData: win.length, checkIns: checked.length },
    symptoms, meds,
    body: { sleepHours: m("device.sleep_hours"), sleepScore: m("device.sleep_score"), hrv: m("device.hrv"), restingHr: m("device.resting_hr"), steps: m("device.steps"),
      glucoseAvg: m("glucose.avg"), glucoseSd: m("glucose.sd"), timeInRangePct: m("glucose.tir"), glucosePeakMax: col("glucose.max").length ? Math.max(...col("glucose.max")) : null },
    mood: { mood: m("mood.mood"), energy: m("mood.energy"), stress: m("mood.stress") },
    nutrition: { calories: m("nutrition.energy"), protein: m("nutrition.protein"), sugar: m("nutrition.sugar"), fiber: m("nutrition.fiber"), caffeine: m("nutrition.caffeine"), daysLogged: col("nutrition.energy").length },
    cycle: { spottingDays: col("cycle.Spotting").filter((v) => v > 0).length, crampDays: col("cycle.Cramps").filter((v) => v > 0).length },
  };
}

export function buildDigest(days, endDate, vocab = {}) {
  const insights = computeInsights(days, { vocab });
  const recent = windowDays(days, endDate, 14).map((d) => {
    const f = dayFeatures(d, vocab);
    return { date: d.date, checkedIn: d.checkedIn, symptoms: Object.fromEntries(Object.entries(f).filter(([k, v]) => k.startsWith("symptom.") && v > 0).map(([k, v]) => [label(k), v])),
      mood: d.mood || {}, sleepHours: f["device.sleep_hours"] ?? null, hrv: f["device.hrv"] ?? null, steps: f["device.steps"] ?? null, glucoseAvg: f["glucose.avg"] ?? null,
      medsTaken: Object.entries(d.meds || {}).filter(([, v]) => v.taken).map(([k]) => k) };
  });
  return {
    generatedFor: endDate,
    note: "Patterns in one person's own data, not proof of cause. Findings are FDR-controlled (q<=0.1); 'tentative' ones deserve a skeptical eye. Symptom stats only use days with a completed check-in.",
    readiness: insights.readiness, tested: insights.tested,
    findings: insights.findings.map(({ outcome, exposure, lag, rho, q, n, text, confidence }) => ({ outcome: label(outcome), exposure: label(exposure), lag, rho, q, n, confidence, text })),
    last7: doctorSummary(days, endDate, 7, vocab), last30: doctorSummary(days, endDate, 30, vocab), recent14: recent,
  };
}

// Plain-text version for pasting into a patient-portal message or showing at an appointment.
export function summaryText(s) {
  const L = [];
  L.push(`Health summary ${s.window.from} to ${s.window.to} (${s.window.checkIns} check-ins out of ${s.window.days} days)`);
  L.push("");
  if (s.symptoms.length) { L.push("Symptoms (days present / days checked; average severity when present, 1=mild 3=severe):"); s.symptoms.forEach((x) => L.push(`- ${x.name}: ${x.daysWith}/${x.daysChecked}, avg ${x.avgWhenPresent}, worst ${x.worst}`)); }
  else L.push(s.window.checkIns ? "Symptoms: none logged on checked days." : "Symptoms: no completed check-ins in this window.");
  if (s.meds.length) { L.push(""); L.push("Medication adherence (days taken / days checked):"); s.meds.forEach((m) => L.push(`- ${m.name}: ${m.taken}/${m.daysChecked}`)); }
  const b = s.body, line = (k, v, u = "") => v != null && L.push(`- ${k}: ${v}${u}`);
  L.push(""); L.push("Body data (daily averages):");
  line("Sleep", b.sleepHours, " h"); line("Sleep score", b.sleepScore); line("HRV", b.hrv, " ms"); line("Resting HR", b.restingHr, " bpm"); line("Steps", b.steps && Math.round(b.steps));
  line("Glucose average", b.glucoseAvg, " mg/dL"); line("Glucose variability (SD)", b.glucoseSd, " mg/dL"); line("Time in range", b.timeInRangePct, "%"); line("Highest glucose", b.glucosePeakMax, " mg/dL");
  L.push(""); L.push("Mood / energy / stress (1-5):"); L.push(`- ${s.mood.mood ?? "–"} / ${s.mood.energy ?? "–"} / ${s.mood.stress ?? "–"}`);
  if (s.nutrition.daysLogged) { L.push(""); L.push(`Nutrition (${s.nutrition.daysLogged} days logged, daily averages): ${s.nutrition.calories ?? "–"} kcal, protein ${s.nutrition.protein ?? "–"} g, sugar ${s.nutrition.sugar ?? "–"} g, fiber ${s.nutrition.fiber ?? "–"} g, caffeine ${s.nutrition.caffeine ?? "–"} mg`); }
  if (s.cycle.spottingDays || s.cycle.crampDays) { L.push(""); L.push(`Cycle: spotting on ${s.cycle.spottingDays} day(s), cramps on ${s.cycle.crampDays} day(s)`); }
  L.push(""); L.push("Self-tracked data from a consumer ring/CGM and my own log — not a clinical measurement.");
  return L.join("\n");
}
