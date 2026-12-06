// Tap components shared by the Today screen and the 60-second check-in. Every tap is saved immediately.
import { chipStyle, INK, LINE, MUTE, MOSS, ROSE, AMBER, sectionLabel } from "./ui.jsx";
import { MOOD_ROWS, SEVERITY, MED_GROUPS } from "./lib/defaults.js";

export function MoodRows({ day, edit, date }) {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {MOOD_ROWS.map((r) => (
        <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 54, fontSize: 12, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{r.label}</div>
          <div style={{ display: "flex", gap: 6, flex: 1 }}>
            {r.faces.map((f, i) => {
              const v = i + 1, on = day.mood?.[r.key] === v;
              return <button key={v} aria-label={`${r.label} ${v} of 5`} aria-pressed={on} onClick={() => edit(date, { merge: { mood: { [r.key]: on ? null : v } } })}
                style={{ flex: 1, height: 44, fontSize: 20, borderRadius: 8, border: `1px solid ${on ? MOSS : LINE}`, background: on ? "#5B7A6326" : "#fff", cursor: "pointer", touchAction: "manipulation" }}>{f}</button>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// tap cycles: unset -> Mild -> Moderate -> Severe -> unset
export function SymptomChips({ names, day, edit, date }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {names.map((n) => {
        const v = day.symptoms?.[n] ?? 0, sev = SEVERITY[v];
        const next = v >= 3 ? null : v + 1;
        return (
          <button key={n} aria-label={`${n}: ${sev.label}. Tap to change`} onClick={() => edit(date, { merge: { symptoms: { [n]: next } } })}
            style={{ ...chipStyle(v > 0, sev.color), display: "flex", alignItems: "center", gap: 6 }}>
            {n}{v > 0 && <span style={{ fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>{sev.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function MedGroups({ config, day, edit, date, only }) {
  const groups = MED_GROUPS.filter((g) => !only || only.includes(g.id));
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {groups.map((g) => {
        const meds = config.meds.filter((m) => m.group === g.id);
        if (!meds.length) return null;
        const taken = (m) => day.meds?.[m.name]?.taken === true;
        const all = meds.every(taken);
        const setAll = () => edit(date, { merge: { meds: Object.fromEntries(meds.map((m) => [m.name, { taken: !all }])) } });
        return (
          <div key={g.id}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={sectionLabel}>{g.label}</div>
              {g.id !== "asNeeded" && <button onClick={setAll} style={{ ...chipStyle(all, MOSS), padding: "6px 12px", fontSize: 12.5 }}>{all ? "✓ All taken" : "Took all as usual"}</button>}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {meds.map((m) => (
                <button key={m.id} aria-pressed={taken(m)} onClick={() => edit(date, { merge: { meds: { [m.name]: { taken: !taken(m) } } } })} style={chipStyle(taken(m), MOSS)}>
                  {taken(m) ? "✓ " : ""}{m.name}{m.dose ? ` ${m.dose}` : ""}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {!config.meds.length && <div style={{ fontSize: 13, color: MUTE }}>No meds yet — add them in Setup.</div>}
    </div>
  );
}

export function HabitRows({ config, day, edit, date }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {config.habits.map((h) => {
        const v = day.habits?.[h.name] ?? 0;
        if (h.kind === "count") {
          return (
            <span key={h.name} style={{ display: "inline-flex", alignItems: "center", gap: 0 }}>
              <button onClick={() => edit(date, { merge: { habits: { [h.name]: v > 0 ? v - 1 : null } } })} aria-label={`less ${h.name}`} style={{ ...chipStyle(false), borderRadius: "22px 0 0 22px", padding: "9px 11px" }}>−</button>
              <span style={{ ...chipStyle(v > 0, AMBER), borderRadius: 0, cursor: "default" }}>{h.name}{v > 0 ? ` · ${v}` : ""}</span>
              <button onClick={() => edit(date, { merge: { habits: { [h.name]: v + 1 } } })} aria-label={`more ${h.name}`} style={{ ...chipStyle(false), borderRadius: "0 22px 22px 0", padding: "9px 11px" }}>+</button>
            </span>
          );
        }
        return <button key={h.name} aria-pressed={v > 0} onClick={() => edit(date, { merge: { habits: { [h.name]: v > 0 ? null : 1 } } })} style={chipStyle(v > 0, AMBER)}>{v > 0 ? "✓ " : ""}{h.name}</button>;
      })}
    </div>
  );
}

export function FoodTags({ config, day, edit, date }) {
  const tags = day.food?.tags || [];
  const toggle = (t) => edit(date, { set: { food: { ...(day.food || {}), tags: tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t] } } });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {config.foodTags.map((t) => <button key={t} aria-pressed={tags.includes(t)} onClick={() => toggle(t)} style={chipStyle(tags.includes(t), "#9C6B4E")}>{tags.includes(t) ? "✓ " : ""}{t}</button>)}
    </div>
  );
}

export function CycleChips({ day, edit, date }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {["Spotting", "Cramps"].map((n) => {
        const v = day.repro?.[n] ?? 0, sev = SEVERITY[v], next = v >= 3 ? null : v + 1;
        return <button key={n} onClick={() => edit(date, { merge: { repro: { [n]: next } } })} style={{ ...chipStyle(v > 0, "#8A5A7A"), display: "flex", gap: 6 }}>{n}{v > 0 && <span style={{ fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>{sev.label}</span>}</button>;
      })}
    </div>
  );
}
export const ROSE_ = ROSE, INK_ = INK;
