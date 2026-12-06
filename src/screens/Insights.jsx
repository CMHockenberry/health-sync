import { useMemo, useState } from "react";
import { Copy, Lock, Unlock, Sparkles } from "lucide-react";
import { cardStyle, sectionLabel, btn, INK, MUTE, MOSS, AMBER, ROSE, LINE, Spark } from "../ui.jsx";
import { computeInsights, weeklyTrend, worstVsBest, label, MIN_CHECKIN_DAYS } from "../lib/analysis.js";
import { doctorSummary, summaryText } from "../lib/summary.js";
import { dayFeatures, dateStr } from "../lib/model.js";

const TREND_KEYS = [
  ["device.sleep_hours", "Sleep (h)", 1], ["device.hrv", "HRV", 0], ["device.steps", "Steps", 0], ["glucose.avg", "Glucose avg", 0],
  ["mood.mood", "Mood (1-5)", 1], ["mood.energy", "Energy (1-5)", 1], ["load.symptoms", "Symptom load / day", 1],
];

function Collapse({ title, children, open = false, right }) {
  const [o, setO] = useState(open);
  return (<div style={cardStyle}><button onClick={() => setO(!o)} style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", width: "100%", fontFamily: "Fraunces, serif", fontSize: 16, color: INK }}><span>{o ? "▾" : "▸"} {title}</span>{right}</button>{o && <div style={{ marginTop: 12 }}>{children}</div>}</div>);
}

export default function Insights({ days }) {
  const list = useMemo(() => Object.values(days), [days]);
  const insights = useMemo(() => computeInsights(list), [list]);
  const checks = insights.readiness.checkInDays, ready = insights.readiness.ready;
  const today = dateStr();
  const summary = useMemo(() => doctorSummary(list, today, 7), [list, today]);
  const [copied, setCopied] = useState("");
  const copy = async (text, id) => { try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(""), 1800); } catch { setCopied("fail"); } };

  const trend = (key) => weeklyTrend(list, key, {}, 8, today).map((w) => w.value);

  const wvb = useMemo(() => worstVsBest(list), [list]);
  const wvbDiffs = useMemo(() => {
    if (!wvb) return [];
    const byDate = Object.fromEntries(list.map((d) => [d.date, dayFeatures(d)]));
    const mean = (dates, k) => { const v = dates.map((d) => byDate[d]?.[k]).filter((x) => x != null); return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const keys = new Set(); wvb.worst.concat(wvb.best).forEach((d) => Object.keys(byDate[d] || {}).forEach((k) => !k.startsWith("symptom.") && !k.startsWith("cycle.") && !k.startsWith("load.") && keys.add(k)));
    const all = list.map((d) => dayFeatures(d));
    return [...keys].map((k) => {
      const a = mean(wvb.worst, k), b = mean(wvb.best, k); const col = all.map((f) => f[k]).filter((x) => x != null);
      if (a == null || b == null || col.length < 10) return null;
      const m = col.reduce((x, y) => x + y, 0) / col.length, sd = Math.sqrt(col.reduce((x, y) => x + (y - m) ** 2, 0) / col.length) || 1;
      return { k, a, b, z: (a - b) / sd };
    }).filter(Boolean).sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).slice(0, 5);
  }, [wvb, list]);

  // connection map: group significant findings by the routine factor
  const byExposure = {};
  insights.findings.forEach((f) => { (byExposure[label(f.exposure)] ??= []).push(f); });
  const fmt = (v) => (Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1));

  const sundayPrompt = "Sunday check-in: please read my health digest (the 'digest' key in my HealthSync store), tell me what stood out this week, which patterns look real vs. tentative, and what's worth raising with my care team. Be skeptical and flag anything you're unsure about.";

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: INK }}>Insights</div>

      <div style={cardStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "Fraunces, serif", fontSize: 16, color: INK, marginBottom: 8 }}>
          {ready ? <Unlock size={16} color={MOSS} /> : <Lock size={16} color={AMBER} />} Pattern-finding {ready ? "is on" : "unlocks at 14 check-ins"}
        </div>
        <div style={{ height: 10, background: "#E4E6DB", borderRadius: 20, overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(100, (checks / 30) * 100)}%`, background: `linear-gradient(90deg,${AMBER},${MOSS})`, transition: "width .5s" }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", color: MUTE, marginTop: 5 }}><span>{checks} check-ins</span><span>14: patterns · 30: stronger · 60+: solid</span></div>
        {!ready && <div style={{ fontSize: 13, color: INK, marginTop: 10 }}>I won't guess before then — with fewer days, "patterns" are mostly coincidence. Trends and your weekly summary below work right now.</div>}
      </div>

      <Collapse title="This week for your doctor" open right={<span style={{ fontSize: 11, color: MUTE }}>last 7 days</span>}>
        <pre style={{ whiteSpace: "pre-wrap", fontFamily: "'IBM Plex Mono', monospace", fontSize: 11.5, color: INK, margin: 0 }}>{summaryText(summary)}</pre>
        <button onClick={() => copy(summaryText(summary), "doc")} style={{ ...btn(true), marginTop: 12, display: "flex", gap: 6, alignItems: "center" }}><Copy size={14} /> {copied === "doc" ? "Copied" : copied === "fail" ? "Couldn't copy — select the text" : "Copy summary"}</button>
      </Collapse>

      <Collapse title="Trends (8 weeks)" open>
        <div style={{ display: "grid", gap: 12 }}>
          {TREND_KEYS.map(([k, name, dp]) => {
            const vals = trend(k), last = [...vals].reverse().find((v) => v != null), prev = vals.slice(0, -1).reverse().find((v) => v != null);
            return (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${LINE}`, paddingBottom: 8 }}>
                <div><div style={{ fontSize: 13, color: INK }}>{name}</div><div style={{ fontSize: 11, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{last != null ? `${last.toFixed(dp)}${prev != null ? ` (${last >= prev ? "+" : ""}${(last - prev).toFixed(dp)} vs prior wk)` : ""}` : "no data yet"}</div></div>
                <Spark values={vals} />
              </div>
            );
          })}
        </div>
      </Collapse>

      <Collapse title={`Patterns I found${ready ? ` (${insights.findings.length})` : ""}`} open={ready}>
        {!ready && <div style={{ fontSize: 13, color: MUTE }}>Locked until 14 check-ins ({checks} so far).</div>}
        {ready && !insights.findings.length && <div style={{ fontSize: 13, color: INK }}>Nothing stands out yet. I tested {insights.tested} possible links and none were strong enough to report. That's a real answer — it keeps me from handing you noise. More days make this sharper.</div>}
        {insights.findings.map((f, i) => (
          <div key={i} style={{ padding: "10px 0", borderBottom: `1px solid ${LINE}` }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
              <span style={{ fontSize: 10.5, fontFamily: "'IBM Plex Mono', monospace", padding: "2px 7px", borderRadius: 10, background: f.confidence === "stronger" ? "#5B7A6326" : "#C98A3B26", color: f.confidence === "stronger" ? "#3F5C48" : "#8A5D20" }}>{f.confidence}</span>
              <span style={{ fontSize: 11, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{f.n} days · {f.lag ? "next day" : "same day"}</span>
            </div>
            <div style={{ fontSize: 13.5, color: INK, lineHeight: 1.45 }}>{f.text}</div>
          </div>
        ))}
        {ready && <div style={{ fontSize: 11.5, color: MUTE, marginTop: 10, lineHeight: 1.5 }}>These are patterns in your own days, not proof of cause — neighboring days influence each other and I can't see everything. "Tentative" ones deserve skepticism. Anything health-relevant is worth raising with your care team rather than acting on alone.</div>}
      </Collapse>

      <Collapse title="How it all connects" open={ready && Object.keys(byExposure).length > 0}>
        {!Object.keys(byExposure).length && <div style={{ fontSize: 13, color: MUTE }}>{ready ? "No links strong enough to draw yet." : "Appears once patterns unlock."}</div>}
        <div style={{ display: "grid", gap: 10 }}>
          {Object.entries(byExposure).map(([exp, fs]) => (
            <div key={exp} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ background: INK, color: "#fff", borderRadius: 14, padding: "5px 11px", fontSize: 12.5 }}>{exp}</span>
              <span style={{ color: MUTE }}>→</span>
              {fs.map((f, i) => <span key={i} style={{ border: `1px solid ${f.worse ? ROSE : MOSS}`, color: f.worse ? ROSE : MOSS, borderRadius: 14, padding: "4px 10px", fontSize: 12 }}>{label(f.outcome)}{f.lag ? " (next day)" : ""} {f.rho > 0 ? "↑" : "↓"}</span>)}
            </div>
          ))}
        </div>
      </Collapse>

      <Collapse title="Your worst days vs best days">
        {!wvb && <div style={{ fontSize: 13, color: MUTE }}>Needs {MIN_CHECKIN_DAYS} check-ins.</div>}
        {wvb && (<>
          <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 8 }}>Averages on your {wvb.k} highest-symptom days vs your {wvb.k} lowest. Descriptive only — small samples, no statistics claimed.</div>
          {wvbDiffs.map((d) => <div key={d.k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${LINE}` }}><span style={{ textTransform: "capitalize" }}>{label(d.k)}</span><span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }}>{fmt(d.a)} vs {fmt(d.b)}</span></div>)}
          {!wvbDiffs.length && <div style={{ fontSize: 13, color: MUTE }}>Not enough overlapping data.</div>}
        </>)}
      </Collapse>

      <div style={{ ...cardStyle, borderColor: AMBER }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center", fontFamily: "Fraunces, serif", fontSize: 15, color: INK }}><Sparkles size={15} color={AMBER} /> Go deeper with Claude on Sunday</div>
        <div style={{ fontSize: 12.5, color: MUTE, margin: "6px 0 10px" }}>The server keeps a fresh digest of everything above. Paste this into your Sunday check-in chat:</div>
        <div style={{ fontSize: 12.5, color: INK, background: "#fff", border: `1px solid ${LINE}`, borderRadius: 4, padding: 10 }}>{sundayPrompt}</div>
        <button onClick={() => copy(sundayPrompt, "sun")} style={{ ...btn(false), marginTop: 10, display: "flex", gap: 6, alignItems: "center" }}><Copy size={14} /> {copied === "sun" ? "Copied" : "Copy prompt"}</button>
      </div>
    </div>
  );
}
