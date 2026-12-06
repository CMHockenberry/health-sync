import { useState } from "react";
import { cardStyle, sectionLabel, btn, chipStyle, inputStyle, INK, MUTE, MOSS, AMBER, LINE } from "../ui.jsx";
import { MoodRows, SymptomChips, MedGroups, HabitRows, FoodTags, CycleChips } from "../parts.jsx";
import { SYMPTOM_GROUPS } from "../lib/defaults.js";
import { emptyDay, dateStr } from "../lib/model.js";

const STEPS = ["Mood", "Body scan", "Meds", "Habits & food"];

export default function CheckIn({ date, days, config, saveConfig, edit, onDone, onClose }) {
  const [step, setStep] = useState(0);
  const [showMore, setShowMore] = useState(false);
  const [custom, setCustom] = useState("");
  const day = days[date] || emptyDay(date);
  const mine = new Set(config.symptoms);

  const addSymptom = (name, severity = 1) => {
    const n = name.trim(); if (!n) return;
    if (!mine.has(n)) saveConfig({ ...config, symptoms: [...config.symptoms, n] });
    edit(date, { merge: { symptoms: { [n]: severity } } });
  };
  const finish = () => {
    // Everything this screen showed and you left untouched becomes a real "none". We store what was asked,
    // so symptoms you add to your library later never rewrite old days.
    const asked = { symptoms: config.symptoms, habits: config.habits.map((h) => h.name), foodTags: config.foodTags, meds: config.meds.map((m) => m.name) };
    edit(date, { set: { checkedIn: true, asked } });
    onDone(date);
  };
  const last = step === STEPS.length - 1;
  const suggestions = SYMPTOM_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !mine.has(i)) })).filter((g) => g.items.length);

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 22, color: INK }}>Check-in <span style={{ fontSize: 13, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{date === dateStr() ? "today" : date}</span></div>
        <button onClick={onClose} style={{ ...btn(false), padding: "6px 12px", fontSize: 12 }}>Save & close</button>
      </div>
      <div style={{ display: "flex", gap: 6 }} aria-label={`step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => <div key={s} style={{ flex: 1, height: 5, borderRadius: 4, background: i <= step ? MOSS : "#E4E6DB" }} />)}
      </div>
      <div style={{ fontSize: 12, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{step + 1}/{STEPS.length} · {STEPS[step]} · every tap is already saved</div>

      {step === 0 && <div style={cardStyle}><div style={sectionLabel}>How was today overall?</div><MoodRows day={day} edit={edit} date={date} /><div style={{ fontSize: 12, color: MUTE, marginTop: 10 }}>Skip any row you can't rate.</div></div>}

      {step === 1 && (
        <>
          <div style={cardStyle}>
            <div style={sectionLabel}>Anything from this list today?</div>
            <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Tap what happened (again to raise the level). <b>Anything you leave alone counts as "none today"</b> — that's what lets me find real patterns.</div>
            <SymptomChips names={config.symptoms} day={day} edit={edit} date={date} />
            <div style={{ marginTop: 12 }}><div style={sectionLabel}>Cycle</div><CycleChips day={day} edit={edit} date={date} /></div>
          </div>
          <div style={cardStyle}>
            <button onClick={() => setShowMore(!showMore)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: INK, fontFamily: "Fraunces, serif", fontSize: 15 }}>{showMore ? "▾" : "▸"} Anything else? Things you might not be tracking</button>
            {showMore && (
              <div style={{ marginTop: 10, display: "grid", gap: 12 }}>
                {suggestions.map((g) => (
                  <div key={g.id}><div style={sectionLabel}>{g.label}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{g.items.map((i) => <button key={i} onClick={() => addSymptom(i)} style={chipStyle(false, AMBER)}>+ {i}</button>)}</div></div>
                ))}
                <div style={{ display: "flex", gap: 8 }}>
                  <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Something else you noticed…" style={inputStyle} onKeyDown={(e) => { if (e.key === "Enter") { addSymptom(custom); setCustom(""); } }} />
                  <button onClick={() => { addSymptom(custom); setCustom(""); }} style={btn(true)}>Add</button>
                </div>
                <div style={{ fontSize: 11.5, color: MUTE }}>Added items join your list and will be asked every day from now on (older days stay "unknown", not "none").</div>
              </div>
            )}
          </div>
        </>
      )}

      {step === 2 && <div style={cardStyle}><div style={sectionLabel}>Meds & supplements</div><div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Tap "Took all as usual" per group, then un-tap anything you skipped.</div><MedGroups config={config} day={day} edit={edit} date={date} /></div>}

      {step === 3 && (
        <>
          <div style={cardStyle}><div style={sectionLabel}>Habits</div><HabitRows config={config} day={day} edit={edit} date={date} /></div>
          <div style={cardStyle}><div style={sectionLabel}>Food suspects</div><FoodTags config={config} day={day} edit={edit} date={date} /></div>
        </>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
        <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} style={{ ...btn(false), opacity: step === 0 ? 0.4 : 1 }}>Back</button>
        {last ? <button onClick={finish} style={{ ...btn(true), flex: 1, background: MOSS, borderColor: MOSS }}>Finish check-in ✓</button> : <button onClick={() => setStep(step + 1)} style={{ ...btn(true), flex: 1 }}>Next</button>}
      </div>
    </div>
  );
}
