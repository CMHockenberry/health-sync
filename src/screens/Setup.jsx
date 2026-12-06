import { useState } from "react";
import { X } from "lucide-react";
import { cardStyle, sectionLabel, btn, chipStyle, inputStyle, INK, MUTE, MOSS, AMBER, ROSE, LINE } from "../ui.jsx";
import { SYMPTOM_GROUPS, MED_GROUPS } from "../lib/defaults.js";
import { locationEnabled, setLocationEnabled } from "../lib/usePlace.js";
import { dateStr } from "../lib/model.js";
import { placeFor } from "../lib/place.js";

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const Card = ({ title, hint, children }) => <div style={cardStyle}><div style={sectionLabel}>{title}</div>{hint && <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>{hint}</div>}{children}</div>;

export default function Setup({ config, saveConfig, status, onRefresh, days = {} }) {
  const [locOn, setLocOn] = useState(locationEnabled());
  const here = placeFor(days, dateStr());
  const [sym, setSym] = useState(""), [food, setFood] = useState(""), [habit, setHabit] = useState(""), [habitKind, setHabitKind] = useState("toggle");
  const [med, setMed] = useState({ name: "", dose: "", group: "morning" });
  const upd = (patch) => saveConfig({ ...config, ...patch });
  const mine = new Set(config.symptoms);
  const cfg = (() => { try { return JSON.parse(localStorage.getItem("health-ledger:server-config") || "{}"); } catch { return {}; } })();

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: INK }}>Setup</div>

      <Card title="Symptoms I track" hint="Tap ✕ to stop asking. Past days keep their data.">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {config.symptoms.map((s) => <button key={s} onClick={() => upd({ symptoms: config.symptoms.filter((x) => x !== s) })} style={{ ...chipStyle(true, ROSE), display: "flex", gap: 6, alignItems: "center" }}>{s} <X size={12} /></button>)}
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input value={sym} onChange={(e) => setSym(e.target.value)} placeholder="Add your own…" style={inputStyle} />
          <button onClick={() => { const n = sym.trim(); if (n && !mine.has(n)) upd({ symptoms: [...config.symptoms, n] }); setSym(""); }} style={btn(true)}>Add</button>
        </div>
        <div style={sectionLabel}>Ideas you might not be tracking</div>
        {SYMPTOM_GROUPS.map((g) => { const items = g.items.filter((i) => !mine.has(i)); if (!items.length) return null; return (
          <div key={g.id} style={{ marginBottom: 8 }}><div style={{ fontSize: 11.5, color: MUTE, marginBottom: 4 }}>{g.label}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{items.map((i) => <button key={i} onClick={() => upd({ symptoms: [...config.symptoms, i] })} style={{ ...chipStyle(false, AMBER), padding: "6px 11px", fontSize: 12.5 }}>+ {i}</button>)}</div></div>); })}
      </Card>

      <Card title="Meds & supplements" hint="Put each in a group so the check-in can confirm 'took all as usual' in one tap.">
        {config.meds.map((m) => (
          <div key={m.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${LINE}` }}>
            <div style={{ flex: 1, fontSize: 13.5, color: INK }}>{m.name}{m.dose ? <span style={{ color: MUTE }}> · {m.dose}</span> : null}</div>
            <select value={m.group} onChange={(e) => upd({ meds: config.meds.map((x) => (x.id === m.id ? { ...x, group: e.target.value } : x)) })} style={{ ...inputStyle, width: "auto", padding: "6px 8px", fontSize: 12.5 }} aria-label={`group for ${m.name}`}>
              {MED_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </select>
            <button aria-label={`remove ${m.name}`} onClick={() => upd({ meds: config.meds.filter((x) => x.id !== m.id) })} style={{ background: "none", border: "none", cursor: "pointer", color: MUTE }}><X size={15} /></button>
          </div>
        ))}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 8, marginTop: 12 }}>
          <input value={med.name} onChange={(e) => setMed({ ...med, name: e.target.value })} placeholder="Name" style={inputStyle} />
          <input value={med.dose} onChange={(e) => setMed({ ...med, dose: e.target.value })} placeholder="Dose" style={inputStyle} />
          <select value={med.group} onChange={(e) => setMed({ ...med, group: e.target.value })} style={inputStyle}>{MED_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
          <button onClick={() => { if (!med.name.trim()) return; upd({ meds: [...config.meds, { id: uid(), name: med.name.trim(), dose: med.dose.trim(), isSupplement: false, group: med.group }] }); setMed({ name: "", dose: "", group: med.group }); }} style={btn(true)}>Add</button>
        </div>
      </Card>

      <Card title="Habits">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {config.habits.map((h) => <button key={h.name} onClick={() => upd({ habits: config.habits.filter((x) => x.name !== h.name) })} style={{ ...chipStyle(true, AMBER), display: "flex", gap: 6, alignItems: "center" }}>{h.name}{h.kind === "count" ? " (count)" : ""} <X size={12} /></button>)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={habit} onChange={(e) => setHabit(e.target.value)} placeholder="Add a habit…" style={inputStyle} />
          <select value={habitKind} onChange={(e) => setHabitKind(e.target.value)} style={{ ...inputStyle, width: 110 }}><option value="toggle">Yes/no</option><option value="count">Count</option></select>
          <button onClick={() => { const n = habit.trim(); if (n && !config.habits.some((h) => h.name === n)) upd({ habits: [...config.habits, { name: n, kind: habitKind }] }); setHabit(""); }} style={btn(true)}>Add</button>
        </div>
      </Card>

      <Card title="Food suspects">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {config.foodTags.map((t) => <button key={t} onClick={() => upd({ foodTags: config.foodTags.filter((x) => x !== t) })} style={{ ...chipStyle(true, "#9C6B4E"), display: "flex", gap: 6, alignItems: "center" }}>{t} <X size={12} /></button>)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={food} onChange={(e) => setFood(e.target.value)} placeholder="Add a suspect…" style={inputStyle} />
          <button onClick={() => { const n = food.trim(); if (n && !config.foodTags.includes(n)) upd({ foodTags: [...config.foodTags, n] }); setFood(""); }} style={btn(true)}>Add</button>
        </div>
      </Card>

      <Card title="Location for weather" hint="When you open the app it saves your rough location (about 1 km) and time zone for the day, so weather and day boundaries follow you when you travel. Stored only on your own server.">
        <div style={{ fontSize: 13, color: INK, marginBottom: 8 }}>
          Today: {here.lat != null ? <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }}>{here.lat}, {here.lon}</span> : "no location saved yet"}{here.tz ? <span style={{ color: MUTE }}> · {here.tz}</span> : null}
        </div>
        <button onClick={() => { setLocationEnabled(!locOn); setLocOn(!locOn); }} aria-pressed={locOn} style={chipStyle(locOn, MOSS)}>{locOn ? "✓ Saving my location" : "Location off (time zone only)"}</button>
        <div style={{ fontSize: 11.5, color: MUTE, marginTop: 8 }}>Days you don't open the app reuse your last saved place.</div>
      </Card>

      <Card title="Connection">
        <div style={{ fontSize: 13, color: INK }}>Server: <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 }}>{cfg.url || "not set"}</span></div>
        <div style={{ fontSize: 12.5, color: status.error ? AMBER : MOSS, margin: "6px 0 10px" }}>{status.error ? `Can't reach server (${status.error}). Everything is saved on this device and will sync when it's back.` : "Connected."}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onRefresh} style={btn(false)}>Sync now</button>
          <button onClick={() => { if (window.confirm("Forget the saved server URL and token on this device?")) { localStorage.removeItem("health-ledger:server-config"); window.location.reload(); } }} style={btn(false)}>Change server / token</button>
        </div>
      </Card>
    </div>
  );
}
