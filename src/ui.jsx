import { Zap, Flame } from "lucide-react";
import { dateStr, shiftDate } from "./lib/model.js";
import { dayTouches } from "./lib/engagement.js";

export const INK = "#1F2A24", PAPER = "#EEF0E9", CARD = "#FBFAF6", LINE = "#D8DBCF", MUTE = "#6B7268";
export const MOSS = "#5B7A63", AMBER = "#C98A3B", ROSE = "#B8615B";
export const sectionLabel = { fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", color: MUTE, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 };
export const cardStyle = { border: `1px solid ${LINE}`, borderRadius: 4, background: CARD, padding: 16 };
export const inputStyle = { border: `1px solid ${LINE}`, borderRadius: 3, padding: "10px 12px", fontSize: 14, fontFamily: "Inter, sans-serif", background: "#fff", color: INK, outline: "none", width: "100%", boxSizing: "border-box" };
export const chipStyle = (active, color = MOSS) => ({
  padding: "9px 14px", borderRadius: 22, border: `1px solid ${active ? color : LINE}`, background: active ? `${color}22` : "#fff",
  color: active ? color : MUTE, fontSize: 13.5, fontFamily: "Inter, sans-serif", fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap", touchAction: "manipulation",
});
export const btn = (primary) => ({
  background: primary ? INK : "transparent", color: primary ? PAPER : INK, border: `1px solid ${primary ? INK : LINE}`, borderRadius: 4,
  padding: "11px 18px", fontSize: 14, fontFamily: "Inter, sans-serif", fontWeight: 500, cursor: "pointer", touchAction: "manipulation",
});

export function Confetti({ show }) {
  if (!show) return null;
  const colors = ["#B8615B", "#5B7A63", "#C98A3B", "#7A8FA6", "#8A5A7A", "#4A8A82"];
  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 200, overflow: "hidden" }}>
      {Array.from({ length: 18 }).map((_, i) => (
        <span key={i} style={{ position: "absolute", top: "-5%", left: `${10 + ((i * 37) % 80)}%`, width: 7, height: 7, borderRadius: i % 2 ? "50%" : 2, background: colors[i % colors.length], animation: `confetti-fall 1.1s ease-in ${(i % 5) * 0.04}s forwards` }} />
      ))}
      <style>{`@keyframes confetti-fall { to { transform: translateY(80vh) rotate(200deg); opacity: 0; } }`}</style>
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div role="status" style={{ position: "fixed", bottom: "calc(78px + env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)", zIndex: 210, background: INK, color: PAPER, padding: "11px 18px", borderRadius: 6, fontSize: 13, display: "flex", alignItems: "center", gap: 8, boxShadow: "0 6px 20px rgba(0,0,0,.18)", maxWidth: "88vw", animation: "toast-in .25s ease-out" }}>
      <span style={{ fontSize: 16 }}>{toast.icon || "✓"}</span>
      <div>{toast.title && <div style={{ fontWeight: 600, fontFamily: "Fraunces, serif", fontSize: 14 }}>{toast.title}</div>}<div style={{ opacity: 0.88 }}>{toast.message}</div></div>
      <style>{`@keyframes toast-in { from { opacity:0; transform: translate(-50%, 8px);} to {opacity:1; transform: translate(-50%,0);} }`}</style>
    </div>
  );
}

export function MomentumMeter({ m }) {
  return (
    <div style={cardStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "Fraunces, serif", fontSize: 15, color: INK }}><Zap size={15} color={AMBER} /> Today's momentum</div>
        <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: MUTE }}>{m.pct}%</span>
      </div>
      <div style={{ height: 10, background: "#E4E6DB", borderRadius: 20, overflow: "hidden", marginBottom: 12 }}>
        <div style={{ height: "100%", width: `${m.pct}%`, background: "linear-gradient(90deg,#C98A3B,#B8615B)", borderRadius: 20, transition: "width .5s ease" }} />
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {m.slots.map((s) => (
          <span key={s.key} style={{ fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", padding: "4px 9px", borderRadius: 20, background: s.done ? "#5B7A6320" : "#00000008", color: s.done ? "#3F5C48" : "#9AA093", border: `1px solid ${s.done ? "#5B7A6355" : LINE}` }}>{s.done ? "✓ " : "· "}{s.label}</span>
        ))}
      </div>
    </div>
  );
}

export function StreakBadge({ n }) {
  return (
    <div style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 8, padding: "12px 16px" }}>
      <Flame size={20} color={n > 0 ? AMBER : "#9AA093"} fill={n > 0 ? AMBER : "none"} />
      <div><div style={{ fontFamily: "Fraunces, serif", fontSize: 20, color: INK, lineHeight: 1 }}>{n}</div><div style={{ fontSize: 11, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>day streak</div></div>
    </div>
  );
}

export function Heatmap({ daysByDate, weeks = 10 }) {
  const list = []; for (let i = weeks * 7 - 1; i >= 0; i--) list.push(shiftDate(dateStr(), -i));
  const tone = (d) => { const c = dayTouches(daysByDate[d]); if (!c) return "#E4E6DB"; if (c >= 12) return "#5B7A63"; if (c >= 7) return "#7C9D82"; if (c >= 3) return "#A9C2AC"; return "#D3E0D5"; };
  return (
    <div style={cardStyle}>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 15, color: INK, marginBottom: 10 }}>Last {weeks} weeks</div>
      <div style={{ display: "grid", gridTemplateRows: "repeat(7, 11px)", gridAutoFlow: "column", gap: 3 }}>
        {list.map((d) => <div key={d} title={d} style={{ width: 11, height: 11, borderRadius: 2, background: tone(d) }} />)}
      </div>
    </div>
  );
}

// tiny sparkline for weekly trends
export function Spark({ values, color = MOSS, w = 120, h = 34 }) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => v != null);
  if (pts.length < 2) return <div style={{ width: w, height: h, fontSize: 11, color: MUTE, display: "flex", alignItems: "center" }}>not enough weeks yet</div>;
  const ys = pts.map(([, v]) => v), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const x = (i) => (i / (values.length - 1)) * (w - 6) + 3, y = (v) => h - 4 - ((v - lo) / span) * (h - 8);
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const [li, lv] = pts[pts.length - 1];
  return <svg width={w} height={h} role="img" aria-label="weekly trend"><path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" /><circle cx={x(li)} cy={y(lv)} r="3" fill={color} /></svg>;
}
