import { ClipboardCheck, RefreshCw, CloudOff } from "lucide-react";
import { cardStyle, sectionLabel, btn, INK, MUTE, MOSS, AMBER, MomentumMeter, StreakBadge, Heatmap } from "../ui.jsx";
import { MoodRows, SymptomChips, MedGroups, HabitRows, FoodTags, CycleChips } from "../parts.jsx";
import { momentum, streak } from "../lib/engagement.js";
import { emptyDay, dateStr, shiftDate } from "../lib/model.js";

const Section = ({ title, children, hint }) => (
  <div style={cardStyle}><div style={sectionLabel}>{title}</div>{hint && <div style={{ fontSize: 12, color: MUTE, margin: "-2px 0 10px" }}>{hint}</div>}{children}</div>
);

export default function Today({ days, config, edit, status, onCheckIn, onRefresh }) {
  const date = dateStr(), day = days[date] || emptyDay(date);
  const yDate = shiftDate(date, -1), yesterdayMissing = !(days[yDate]?.checkedIn);
  const m = momentum(day, config), st = streak(days);
  const symptomNames = config.symptoms;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <div style={{ fontFamily: "Fraunces, serif", fontSize: 26, color: INK, lineHeight: 1.1 }}>{new Date().toLocaleDateString(undefined, { weekday: "long" })}</div>
          <div style={{ fontSize: 12, color: MUTE, fontFamily: "'IBM Plex Mono', monospace" }}>{new Date().toLocaleDateString(undefined, { month: "long", day: "numeric" })}</div>
        </div>
        <button onClick={onRefresh} aria-label="sync now" style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 5, color: status.error ? AMBER : MUTE, fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
          {status.error ? <CloudOff size={14} /> : <RefreshCw size={13} />}{status.pending ? `${status.pending} waiting to sync` : status.error ? "offline — saved on this phone" : "synced"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 12 }}><StreakBadge n={st} /><MomentumMeter m={m} /></div>

      <button onClick={() => onCheckIn(date)} style={{ ...cardStyle, textAlign: "left", cursor: "pointer", borderColor: day.checkedIn ? MOSS : AMBER, display: "flex", gap: 12, alignItems: "center" }}>
        <ClipboardCheck size={26} color={day.checkedIn ? MOSS : AMBER} />
        <div>
          <div style={{ fontFamily: "Fraunces, serif", fontSize: 16, color: INK }}>{day.checkedIn ? "Today's check-in is done ✓" : "60-second check-in"}</div>
          <div style={{ fontSize: 12.5, color: MUTE }}>{day.checkedIn ? "Tap to review or add something you missed." : "Confirms what you did and didn't feel today. This is what makes your patterns trustworthy."}</div>
        </div>
      </button>
      {yesterdayMissing && <button onClick={() => onCheckIn(yDate)} style={{ ...btn(false), textAlign: "left", fontSize: 13 }}>↩ Yesterday has no check-in — fill it in (60 seconds)?</button>}

      <Section title="How are you?"><MoodRows day={day} edit={edit} date={date} /></Section>
      <Section title="Symptoms" hint="Tap once = mild, again = moderate, again = severe, again = clear. Peak of the day.">
        <SymptomChips names={symptomNames} day={day} edit={edit} date={date} />
      </Section>
      <Section title="Meds & supplements"><MedGroups config={config} day={day} edit={edit} date={date} /></Section>
      <Section title="Habits"><HabitRows config={config} day={day} edit={edit} date={date} /></Section>
      <Section title="Food triggers" hint="Calories & macros come from MyFitnessPal automatically — this is just for suspects."><FoodTags config={config} day={day} edit={edit} date={date} /></Section>
      <Section title="Cycle"><CycleChips day={day} edit={edit} date={date} /></Section>
      <Heatmap daysByDate={days} />
    </div>
  );
}
