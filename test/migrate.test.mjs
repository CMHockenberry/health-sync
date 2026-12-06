import test from "node:test";
import assert from "node:assert/strict";
import { migrateEntries } from "../src/lib/migrate.js";
import { nutritionKey, sumNutrition } from "../src/lib/nutrition.js";

test("nutrition keys: keeps intake, drops burned energy", () => {
  assert.equal(nutritionKey("dietary_energy"), "energy"); assert.equal(nutritionKey("active_energy"), null);
  assert.equal(nutritionKey("Total Fat"), "fat"); assert.equal(nutritionKey("saturated_fat"), null); assert.equal(nutritionKey("carbohydrates"), "carbs");
});
test("nutrition is summed per day, kJ converted", () => {
  const s = sumNutrition([{ date: "d", metric: "protein", value: 20 }, { date: "d", metric: "protein", value: 35 }, { date: "d", metric: "dietary_energy", value: 4184, units: "kJ" }]);
  assert.equal(s.d.protein, 55); assert.equal(s.d.energy, 1000);
});
test("legacy entries -> per-day records, duplicates collapsed", () => {
  const e = [
    { type: "symptom", name: "Brain fog", value: "5", date: "2026-06-30" },
    { type: "symptom", name: "Brain fog", value: "7", date: "2026-06-30" },
    { type: "symptom", name: "Dry", value: "1", date: "2026-06-30", notes: "context tag" },
    { type: "medication", name: "Vyvanse 20mg", value: "1", date: "2026-06-30" },
    { type: "medication", name: "Vyvanse 20mg", value: "1", date: "2026-06-30" },
    { type: "medication", name: "Vitamin D3 (supplement)", value: "1", date: "2026-06-30" },
    { type: "mood", name: "Mood", value: "8", date: "2026-06-30" },
    { type: "metric", name: "sleep_total_sleep_minutes", value: 385, date: "2026-06-30", notes: "source: ultrahuman" },
    { type: "metric", name: "protein", value: 30, date: "2026-06-30", notes: "source: apple_health" },
    { type: "metric", name: "protein", value: 25, date: "2026-06-30", notes: "source: apple_health" },
    { type: "metric", name: "weird_thing", value: 1, date: "2026-06-30", notes: "source: ultrahuman" },
  ];
  const { days, report } = migrateEntries(e);
  assert.equal(days.length, 1); const d = days[0];
  assert.equal(d.symptoms["Brain fog"], 3); assert.deepEqual(Object.keys(d.meds).sort(), ["Vitamin D3", "Vyvanse 20mg"]);
  assert.equal(report.duplicates, 1); assert.equal(d.mood.mood, 4); assert.equal(d.device.sleep_hours, 6.42); assert.equal(d.nutrition.protein, 55);
  assert.equal(d.checkedIn, false); assert.equal(report.unmappedMetrics.weird_thing, 1);
});
