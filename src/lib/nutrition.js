// Maps Apple Health / Health Auto Export nutrition names to a few clean keys and SUMS them per day
// (food is additive: three meals = three amounts added together, never averaged).
const ORDER = [
  ["energy", /(dietary_)?energy|calories/, /active|basal|burn|resting/],
  ["protein", /protein/], ["carbs", /carbohydrate|carbs/], ["fat", /(^|_)(total_)?fat(_total)?$/, /saturated|mono|poly|trans/],
  ["sugar", /sugar/], ["fiber", /fiber|fibre/], ["sodium", /sodium/], ["caffeine", /caffeine/], ["water", /water/],
  ["cholesterol", /cholesterol/], ["potassium", /potassium/], ["calcium", /calcium/], ["iron", /(^|_)iron/], ["magnesium", /magnesium/],
];
export function nutritionKey(name) {
  const n = String(name).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  for (const [key, re, ex] of ORDER) if (re.test(n) && !(ex && ex.test(n))) return key;
  return null;
}
export const isNutritionMetric = (name) => nutritionKey(name) !== null;

// rows: [{date, metric, value, units?}] -> { date: {key: sum} }
export function sumNutrition(rows) {
  const out = {};
  for (const r of rows) {
    const key = nutritionKey(r.metric); if (!key) continue;
    let v = r.value; if (key === "energy" && /kj/i.test(r.units || "")) v = v / 4.184;
    out[r.date] ??= {}; out[r.date][key] = Math.round(((out[r.date][key] || 0) + v) * 10) / 10;
  }
  return out;
}
