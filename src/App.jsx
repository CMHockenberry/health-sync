import { useEffect, useMemo, useRef, useState } from "react";
import { Home, BarChart3, SlidersHorizontal } from "lucide-react";
import { useStore } from "./lib/store.js";
import { earnedBadges, BADGES } from "./lib/engagement.js";
import { discoveries } from "./lib/discovery.js";
import { dateStr } from "./lib/model.js";
import { usePlace } from "./lib/usePlace.js";
import { PAPER, INK, MUTE, LINE, Confetti, Toast, cardStyle } from "./ui.jsx";
import Today from "./screens/Today.jsx";
import CheckIn from "./screens/CheckIn.jsx";
import Insights from "./screens/Insights.jsx";
import Setup from "./screens/Setup.jsx";

const FONT_LINK = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap";
const TABS = [["today", "Today", Home], ["insights", "Insights", BarChart3], ["setup", "Setup", SlidersHorizontal]];

export default function App() {
  const { days, config, status, edit, saveConfig, refresh } = useStore();
  usePlace(status.loaded, days, edit);
  const [tab, setTab] = useState("today");
  const [checkIn, setCheckIn] = useState(null); // date being checked in, or null
  const [toast, setToast] = useState(null), [confetti, setConfetti] = useState(false);
  const seen = useRef(null); const timer = useRef(null);

  useEffect(() => { // fonts
    if (document.getElementById("hl-fonts")) return;
    const l = document.createElement("link"); l.id = "hl-fonts"; l.rel = "stylesheet"; l.href = FONT_LINK; document.head.appendChild(l);
  }, []);

  // badges: remember which ones were already celebrated (stored with the rest of your data)
  useEffect(() => { (async () => { try { const r = await window.storage.get("seenBadges2"); seen.current = new Set(r ? JSON.parse(r.value) : []); } catch { seen.current = new Set(); } })(); }, []);
  const earned = useMemo(() => earnedBadges(days), [days]);
  const say = (t, c) => { setToast(t); if (c) { setConfetti(true); setTimeout(() => setConfetti(false), 1200); } clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 5200); };

  const onDone = (date) => {
    setCheckIn(null); setTab("today");
    const nextDays = { ...days, [date]: { ...(days[date] || {}), checkedIn: true } };
    const nb = earnedBadges(nextDays).filter((b) => seen.current && !seen.current.has(b));
    if (nb.length && seen.current) { nb.forEach((b) => seen.current.add(b)); window.storage.set("seenBadges2", JSON.stringify([...seen.current])); const m = BADGES[nb[0]]; say({ icon: m.icon, title: "Unlocked", message: m.label }, true); return; }
    const facts = discoveries(nextDays, dateStr()); say({ icon: "✨", title: "Check-in done", message: facts[Math.floor(Math.random() * facts.length)] }, false);
  };

  const wrap = { minHeight: "100vh", background: PAPER, color: INK, fontFamily: "Inter, sans-serif", textAlign: "left" };
  if (!config) return <div style={{ ...wrap, padding: 40, color: MUTE }}>Loading…</div>;

  return (
    <div style={wrap}>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "calc(18px + env(safe-area-inset-top)) 16px calc(100px + env(safe-area-inset-bottom))" }}>
        {status.loaded && status.legacyEntries && !status.error && Object.keys(days).length === 0 && (
          <div style={{ ...cardStyle, marginBottom: 14, fontSize: 13 }}>Your older log hasn't been converted to the new format yet — it still exists safely on the server. Ask Claude Code to run the one-time migration (step 3 in the deploy notes).</div>
        )}
        {checkIn ? (
          <CheckIn date={checkIn} days={days} config={config} saveConfig={saveConfig} edit={edit} onDone={onDone} onClose={() => setCheckIn(null)} />
        ) : tab === "today" ? (
          <Today days={days} config={config} edit={edit} status={status} onCheckIn={setCheckIn} onRefresh={refresh} />
        ) : tab === "insights" ? <Insights days={days} /> : <Setup config={config} saveConfig={saveConfig} status={status} onRefresh={refresh} days={days} />}
      </div>

      {!checkIn && (
        <nav aria-label="main" style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#FBFAF6EE", backdropFilter: "blur(8px)", borderTop: `1px solid ${LINE}`, paddingBottom: "env(safe-area-inset-bottom)", zIndex: 100 }}>
          <div style={{ maxWidth: 560, margin: "0 auto", display: "flex" }}>
            {TABS.map(([id, label, Icon]) => (
              <button key={id} onClick={() => setTab(id)} aria-current={tab === id} style={{ flex: 1, padding: "10px 0 8px", background: "none", border: "none", cursor: "pointer", color: tab === id ? INK : MUTE, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", fontWeight: tab === id ? 600 : 400 }}>
                <Icon size={20} />{label}
              </button>
            ))}
          </div>
        </nav>
      )}
      <Confetti show={confetti} /><Toast toast={toast} />
      {earned.length === 0 && null}
    </div>
  );
}
