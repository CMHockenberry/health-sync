import test from "node:test";
import assert from "node:assert/strict";
import { computeInsights, benjaminiHochberg } from "../src/lib/analysis.js";
import { emptyDay, shiftDate } from "../src/lib/model.js";

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Build N days with a planted effect: dairy today -> bloating higher today; poor sleep -> brain fog next day.
function synth(n, seed, { plant = true } = {}) {
  const r = rng(seed); const days = [];
  let prevSleep = 7;
  for (let i = 0; i < n; i++) {
    const d = emptyDay(shiftDate("2026-06-01", i)); d.checkedIn = true;
    const dairy = r() < 0.4; const sleep = 5 + r() * 4;
    if (dairy) d.food.tags.push("Dairy");
    d.device.sleep_hours = sleep; d.device.steps = 2000 + r() * 9000; d.weather.pressure = 1000 + r() * 20;
    d.habits.Water = Math.round(r() * 8);
    const noise = () => (r() < 0.25 ? 1 : 0);
    d.symptoms["Bloating"] = plant ? Math.min(3, (dairy ? 2 : 0) + noise()) : Math.min(3, Math.round(r() * 3));
    d.symptoms["Brain fog"] = plant ? Math.min(3, (prevSleep < 6 ? 2 : 0) + noise()) : Math.min(3, Math.round(r() * 3));
    d.symptoms["Headache"] = Math.min(3, Math.round(r() * 2)); // pure noise
    d.mood.mood = 1 + Math.round(r() * 4);
    prevSleep = sleep; days.push(d);
  }
  return days;
}

test("not enough check-ins -> no findings, reports readiness", () => {
  const out = computeInsights(synth(8, 1));
  assert.equal(out.findings.length, 0); assert.equal(out.readiness.ready, false);
});

test("planted effects are found", () => {
  const out = computeInsights(synth(90, 2), { vocab: { knownFoodTags: ["Dairy"] } });
  const hit = (o, e) => out.findings.find((f) => f.outcome === o && f.exposure === e);
  assert.ok(hit("symptom.Bloating", "food.Dairy"), JSON.stringify(out.findings.map((f) => [f.outcome, f.exposure, f.lag])));
  const fog = out.findings.find((f) => f.outcome === "symptom.Brain fog" && f.exposure === "device.sleep_hours" && f.lag === 1);
  assert.ok(fog); assert.ok(fog.rho < 0);
});

test("pure noise stays quiet", () => {
  let total = 0;
  for (let s = 10; s < 16; s++) total += computeInsights(synth(60, s, { plant: false }), { vocab: { knownFoodTags: ["Dairy"] } }).findings.filter((f) => f.outcome !== "symptom.Headache" || true).length;
  assert.ok(total <= 3, `expected few false positives across 6 noise datasets, got ${total}`);
});

test("BH keeps only small p-values", () => {
  const { keep } = benjaminiHochberg([0.001, 0.2, 0.5, 0.9, 0.003]);
  assert.deepEqual(keep, [true, false, false, false, true]);
});
