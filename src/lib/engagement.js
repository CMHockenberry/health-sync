import { shiftDate, dateStr } from "./model.js";

// A day "counts" if you did the check-in, or tapped at least 3 things.
export function dayTouches(day) {
  if (!day) return 0;
  const n = (o) => Object.keys(o || {}).length;
  return n(day.symptoms) + n(day.habits) + n(day.meds) + n(day.mood) + n(day.repro) + (day.food?.tags?.length || 0) + (day.checkedIn ? 5 : 0);
}
export const dayCounts = (day) => !!day && (day.checkedIn || dayTouches(day) >= 3);

// Forgiving streak: one missed day is forgiven unless another miss happened in the previous 6 days.
// (A single bad day shouldn't erase two weeks of effort — and shame is a bad motivator.)
export function streak(daysByDate, today = dateStr()) {
  let d = today, n = 0, lastMiss = null;
  if (!dayCounts(daysByDate[d])) d = shiftDate(d, -1); // today isn't over yet
  for (let guard = 0; guard < 800; guard++) {
    if (dayCounts(daysByDate[d])) { n++; d = shiftDate(d, -1); continue; }
    const prevForgiven = lastMiss && Math.round((new Date(lastMiss) - new Date(d)) / 864e5) <= 6;
    if (!prevForgiven && dayCounts(daysByDate[shiftDate(d, -1)])) { lastMiss = d; d = shiftDate(d, -1); continue; }
    break;
  }
  return n;
}

export const BADGES = {
  streak3: { label: "3-day streak", icon: "🔥" }, streak7: { label: "1-week streak", icon: "🔥" }, streak14: { label: "2-week streak", icon: "🔥" },
  streak30: { label: "30-day streak", icon: "🏆" }, streak60: { label: "60-day streak", icon: "🏆" },
  checkin1: { label: "First check-in", icon: "✅" }, checkin7: { label: "7 check-ins", icon: "📓" }, checkin14: { label: "14 check-ins: patterns unlocked", icon: "🔓" },
  checkin30: { label: "30 check-ins: stronger patterns", icon: "🧭" }, checkin60: { label: "60 check-ins", icon: "🗺️" },
  meds7: { label: "Meds logged 7 days", icon: "💊" }, zeroDay: { label: "First symptom-free day", icon: "🌤️" },
};
export function earnedBadges(daysByDate) {
  const days = Object.values(daysByDate); const checks = days.filter((d) => d.checkedIn).length; const st = streak(daysByDate);
  const out = [];
  [3, 7, 14, 30, 60].forEach((n) => st >= n && out.push(`streak${n}`));
  [1, 7, 14, 30, 60].forEach((n) => checks >= n && out.push(`checkin${n}`));
  if (days.filter((d) => Object.values(d.meds || {}).some((m) => m.taken)).length >= 7) out.push("meds7");
  if (days.some((d) => d.checkedIn && !Object.values(d.symptoms || {}).some((v) => v > 0))) out.push("zeroDay");
  return out;
}

// Today's "slots" for the momentum meter
export function momentum(day, config) {
  const has = (o) => o && Object.keys(o).length > 0;
  const slots = [
    { key: "mood", label: "Mood", done: has(day?.mood) },
    { key: "body", label: "Body", done: has(day?.symptoms) || !!day?.checkedIn },
    { key: "meds", label: "Meds", done: has(day?.meds) },
    { key: "care", label: "Habits", done: has(day?.habits) || (day?.food?.tags?.length || 0) > 0 },
    { key: "check", label: "Check-in", done: !!day?.checkedIn },
  ];
  const filled = slots.filter((s) => s.done).length;
  return { slots, filled, pct: Math.round((filled / slots.length) * 100) };
}
