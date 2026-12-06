import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { curateDevice, curateGlucose } from "../src/lib/ultrahuman.js";

const FIX = process.env.UH_FIXTURE || "/mnt/user-data/uploads/attachment.txt";
test("real fixture: curated device numbers", { skip: !fs.existsSync(FIX) }, () => {
  const t = fs.readFileSync(FIX, "utf8"); const j = JSON.parse(t.slice(t.indexOf("{")));
  const dev = curateDevice(j.data.metrics["2026-07-09"]);
  assert.equal(dev.sleep_score, 79); assert.equal(dev.sleep_hours, 6.42); assert.equal(dev.deep_sleep_min, 65);
  assert.equal(dev.hrv, 27); assert.equal(dev.steps, 20); assert.equal(dev.recovery_index, 64);
  assert.ok(!("glucose_avg" in dev));
});
test("glucose stats from raw readings", () => {
  const t0 = 1783569600; const vals = [];
  for (let i = 0; i < 96; i++) vals.push({ timestamp: t0 + i * 900, value: i >= 40 && i < 46 ? 170 : 100 });
  const g = curateGlucose([{ type: "glucose", object: { values: vals } }], { tz: "UTC" });
  assert.equal(g.max, 170); assert.equal(g.spikes, 1); assert.ok(g.tir < 100 && g.tir > 90); assert.equal(g.readings, 96);
});
test("glucose falls back to daily numbers when no raw readings", () => {
  const g = curateGlucose([{ type: "glucose", object: { values: [] } }, { type: "average_glucose", object: { value: 105 } }]);
  assert.equal(g.avg, 105);
});
