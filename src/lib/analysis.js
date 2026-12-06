// Pattern-finding engine. Design goals, in plain terms:
//  - Only say something when there is enough data (gating), otherwise say how much more is needed.
//  - Use rank correlation (robust to outliers, works for 0/1 and 0-3 scales) with a permutation test.
//  - Test many pairs, so control the false-discovery rate (Benjamini-Hochberg) rather than trusting raw p.
//  - Report an effect in human units ("on X days vs Y days"), not just r.
//  - These are PATTERNS in your own data, not proof of cause. Neighbouring days are not independent,
//    so the wording stays "tends to", and strong claims are left to you + your care team.
import { dayFeatures, shiftDate } from "./model.js";

export const MIN_CHECKIN_DAYS = 14;   // below this, no pattern claims at all
export const MIN_PAIRS = 12;          // overlapping day-pairs needed for a test
export const MIN_SIDE = 4;            // for 0/1 exposures: at least this many days on each side
export const FDR = 0.1;               // accept ~10% of reported findings may be false
export const PERMS = 1000;

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function ranks(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

function pearson(x, y) {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx === 0 || syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
}

export function spearmanPerm(x, y, rng, perms = PERMS) {
  const rx = ranks(x), ry = ranks(y);
  const obs = pearson(rx, ry);
  let ge = 0;
  const p = ry.slice();
  for (let i = 0; i < perms; i++) {
    for (let j = p.length - 1; j > 0; j--) { const k = Math.floor(rng() * (j + 1)); [p[j], p[k]] = [p[k], p[j]]; }
    if (Math.abs(pearson(rx, p)) >= Math.abs(obs) - 1e-12) ge++;
  }
  return { rho: obs, p: (ge + 1) / (perms + 1) };
}

export function benjaminiHochberg(ps, q = FDR) {
  const m = ps.length;
  const order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]);
  let cutoff = -1;
  order.forEach(([p], k) => { if (p <= ((k + 1) / m) * q) cutoff = k; });
  const keep = new Array(m).fill(false), adj = new Array(m).fill(1);
  let running = 1;
  for (let k = m - 1; k >= 0; k--) { running = Math.min(running, (order[k][0] * m) / (k + 1)); adj[order[k][1]] = Math.min(1, running); }
  order.forEach(([, i], k) => { if (k <= cutoff) keep[i] = true; });
  return { keep, adj };
}

// ---------- labels ----------
const SECTION_LABEL = { symptom: "", mood: "", habit: "", food: "eating ", med: "taking ", cycle: "", device: "", glucose: "", nutrition: "", weather: "" };
const NICE = {
  "device.sleep_hours": "sleep duration", "device.sleep_score": "sleep score", "device.sleep_efficiency": "sleep efficiency",
  "device.deep_sleep_min": "deep sleep", "device.rem_min": "REM sleep", "device.hrv": "HRV", "device.resting_hr": "resting heart rate",
  "device.recovery_index": "recovery", "device.steps": "steps", "device.temp_dev": "skin temperature", "device.active_min": "active minutes",
  "glucose.avg": "average glucose", "glucose.sd": "glucose variability", "glucose.tir": "time in range", "glucose.spikes": "glucose spikes",
  "glucose.max": "peak glucose", "glucose.overnight_avg": "overnight glucose",
  "load.symptoms": "overall symptom load", "mood.mood": "mood", "mood.energy": "energy", "mood.stress": "stress",
  "weather.pressure": "barometric pressure", "weather.pressure_range": "pressure swing during the day", "weather.temp_max": "high temperature", "weather.humidity": "humidity",
  "nutrition.sugar": "sugar", "nutrition.protein": "protein", "nutrition.carbs": "carbs", "nutrition.fiber": "fiber", "nutrition.energy": "calories", "nutrition.caffeine": "caffeine", "nutrition.sodium": "sodium", "nutrition.fat": "fat", "nutrition.water": "water",
};
export function label(key) {
  if (NICE[key]) return NICE[key];
  const [sec, ...rest] = key.split(".");
  const name = rest.join(".").replace(/_/g, " ");
  return `${SECTION_LABEL[sec] || ""}${name}`.trim();
}
const sectionOf = (key) => key.split(".")[0];
// "Is the OUTCOME better when higher?" used only to word findings (good/bad), not for stats.
const HIGHER_IS_BETTER = new Set(["mood.mood", "mood.energy", "device.sleep_score", "device.sleep_hours", "device.sleep_efficiency", "device.hrv", "device.recovery_index", "glucose.tir"]);

// ---------- main ----------
// days: array of day records (any order). Returns structured insights.
export function computeInsights(days, opts = {}) {
  const { seed = 7, perms = PERMS, lags = [0, 1], vocab = {} } = opts;
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(sorted.map((d) => [d.date, d]));
  const feats = new Map(sorted.map((d) => [d.date, dayFeatures(d, vocab)]));
  const checked = sorted.filter((d) => d.checkedIn);

  const readiness = { checkInDays: checked.length, needed: MIN_CHECKIN_DAYS, ready: checked.length >= MIN_CHECKIN_DAYS };
  const out = { readiness, findings: [], tested: 0, outcomes: [] };
  if (!readiness.ready) return out;

  // Outcomes: symptoms that actually vary + mood + a few body signals.
  const keys = new Set();
  for (const f of feats.values()) for (const k of Object.keys(f)) keys.add(k);
  const outcomeKeys = [...keys].filter((k) =>
    k.startsWith("symptom.") || k.startsWith("cycle.") || k === "load.symptoms" || ["mood.mood", "mood.energy", "mood.stress", "device.sleep_score", "device.hrv", "glucose.avg", "glucose.spikes"].includes(k));
  const exposureKeys = [...keys].filter((k) => !k.startsWith("symptom.") && !k.startsWith("cycle.") && !k.startsWith("load."));
  // symptoms may also be exposures for mood/sleep ("bad stomach days then poor sleep") — keep it simple and exclude.

  const rng = mulberry32(seed);
  const raw = [];

  for (const ok of outcomeKeys) {
    // outcome days: for symptoms only check-in days (explicit zeros); for metrics any day with a value
    const isLogged = ok.startsWith("symptom.") || ok.startsWith("cycle.") || ok.startsWith("load.") || ok.startsWith("mood.");
    const oDays = sorted.filter((d) => ok in feats.get(d.date) && (!isLogged || d.checkedIn || ok.startsWith("mood.")));
    const ovals = oDays.map((d) => feats.get(d.date)[ok]);
    if (oDays.length < MIN_PAIRS || new Set(ovals).size < 2) continue;
    out.outcomes.push({ key: ok, days: oDays.length });

    for (const ek of exposureKeys) {
      if (ek === ok) continue;
      for (const lag of lags) {
        // same-device-family at lag 0 is usually the same measurement (sleep vs HRV from one night) — skip
        if (lag === 0 && sectionOf(ek) === sectionOf(ok) && sectionOf(ek) !== "mood") continue;
        if (lag === 0 && sectionOf(ek) === "mood" && sectionOf(ok) === "mood") continue;
        const xs = [], ys = [];
        for (const d of oDays) {
          const ef = feats.get(shiftDate(d.date, -lag));
          if (ef && ek in ef) { xs.push(ef[ek]); ys.push(feats.get(d.date)[ok]); }
        }
        if (xs.length < MIN_PAIRS || new Set(xs).size < 2 || new Set(ys).size < 2) continue;
        const binary = xs.every((v) => v === 0 || v === 1);
        if (binary) {
          const n1 = xs.filter((v) => v === 1).length;
          if (n1 < MIN_SIDE || xs.length - n1 < MIN_SIDE) continue;
        }
        const { rho, p } = spearmanPerm(xs, ys, rng, perms);
        raw.push({ outcome: ok, exposure: ek, lag, rho, p, n: xs.length, xs, ys, binary });
      }
    }
  }

  out.tested = raw.length;
  if (!raw.length) return out;
  const { keep, adj } = benjaminiHochberg(raw.map((r) => r.p));
  const findings = [];
  raw.forEach((r, i) => {
    if (!keep[i] || Math.abs(r.rho) < 0.25) return; // also require a non-trivial effect size
    findings.push(describe(r, adj[i]));
  });
  findings.sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho));
  // keep at most 2 per outcome and drop mirror duplicates so the list stays readable
  const per = {};
  out.findings = findings.filter((f) => (per[f.outcome] = (per[f.outcome] || 0) + 1) <= 3);
  return out;
}

function describe(r, q) {
  const { xs, ys, binary, outcome, exposure, lag, rho, n } = r;
  let withMean, withoutMean, nWith, nWithout;
  if (binary) {
    const a = ys.filter((_, i) => xs[i] === 1), b = ys.filter((_, i) => xs[i] === 0);
    withMean = mean(a); withoutMean = mean(b); nWith = a.length; nWithout = b.length;
  } else {
    const sorted = xs.map((v, i) => [v, i]).sort((p, q2) => p[0] - q2[0]);
    const t = Math.max(3, Math.floor(sorted.length / 3));
    const lo = sorted.slice(0, t).map(([, i]) => ys[i]), hi = sorted.slice(-t).map(([, i]) => ys[i]);
    withMean = mean(hi); withoutMean = mean(lo); nWith = hi.length; nWithout = lo.length;
  }
  const when = lag === 0 ? "same day" : "the day before";
  const worse = HIGHER_IS_BETTER.has(outcome) ? withMean < withoutMean : withMean > withoutMean;
  const fmt = (v) => (Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1));
  const exp = binary ? label(exposure) : `higher ${label(exposure)}`;
  const text = binary
    ? `${capital(label(outcome))} averaged ${fmt(withMean)} on ${nWith} days with ${exp} (${when}) vs ${fmt(withoutMean)} on ${nWithout} days without.`
    : `${capital(label(outcome))} averaged ${fmt(withMean)} on your highest-${label(exposure)} days (${when}) vs ${fmt(withoutMean)} on your lowest.`;
  return { outcome, exposure, lag, rho: Math.round(rho * 100) / 100, q: Math.round(q * 1000) / 1000, n, withMean, withoutMean, nWith, nWithout, binary, worse, text,
    confidence: q < 0.02 && Math.abs(rho) >= 0.4 ? "stronger" : "tentative" };
}
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- simple trends (always shown; no stats claims) ----------
export function weeklyTrend(days, key, vocab = {}, weeks = 8, endDate) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const end = endDate || sorted[sorted.length - 1]?.date;
  if (!end) return [];
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const vals = [];
    for (let i = 0; i < 7; i++) {
      const date = shiftDate(end, -(w * 7 + i));
      const d = sorted.find((x) => x.date === date);
      if (!d) continue;
      const f = dayFeatures(d, vocab);
      if (key in f && (!(key.startsWith("symptom.") || key.startsWith("load.")) || d.checkedIn)) vals.push(f[key]);
    }
    out.push({ weekEnding: shiftDate(end, -w * 7), n: vals.length, value: vals.length ? mean(vals) : null });
  }
  return out;
}

// Bad-day finder: what did your worst days have in common compared with your best?
export function worstVsBest(days, vocab = {}, topFrac = 0.25) {
  const checked = days.filter((d) => d.checkedIn).sort((a, b) => a.date.localeCompare(b.date));
  if (checked.length < MIN_CHECKIN_DAYS) return null;
  const burden = checked.map((d) => {
    const f = dayFeatures(d, vocab);
    const s = Object.entries(f).filter(([k]) => k.startsWith("symptom.")).reduce((a, [, v]) => a + v, 0);
    return { d, burden: s };
  });
  const k = Math.max(3, Math.round(burden.length * topFrac));
  const order = [...burden].sort((a, b) => b.burden - a.burden);
  return { worst: order.slice(0, k).map((x) => x.d.date), best: order.slice(-k).map((x) => x.d.date), k };
}
