// A small "today's discovery" reward after a check-in. Uses only real numbers from the log.
import { dayFeatures, shiftDate } from "./model.js";
import { MIN_CHECKIN_DAYS } from "./analysis.js";

const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export function discoveries(days, today) {
  const list = Object.values(days), f = (d) => dayFeatures(d);
  const out = [];
  const checks = list.filter((d) => d.checkedIn).length;
  if (checks < MIN_CHECKIN_DAYS) out.push(`${checks} of ${MIN_CHECKIN_DAYS} check-ins — ${MIN_CHECKIN_DAYS - checks} more until pattern-finding switches on.`);
  const week = (from, to, key) => { const v = []; for (let i = from; i <= to; i++) { const d = days[shiftDate(today, -i)]; if (d) { const x = f(d)[key]; if (x != null) v.push(x); } } return avg(v); };
  const s1 = week(0, 6, "device.sleep_hours"), s0 = week(7, 13, "device.sleep_hours");
  if (s1 != null) out.push(s0 != null ? `Sleep averaged ${s1.toFixed(1)}h over the last 7 days (${s1 >= s0 ? "+" : ""}${(s1 - s0).toFixed(1)}h vs the week before).` : `Sleep averaged ${s1.toFixed(1)}h over the last 7 days.`);
  const st = week(0, 6, "device.steps"); if (st != null) out.push(`Steps averaged ${Math.round(st).toLocaleString()} a day this week.`);
  const clear = list.filter((d) => d.checkedIn && !Object.values(d.symptoms || {}).some((v) => v > 0)).length;
  if (clear > 0) out.push(`${clear} symptom-free ${clear === 1 ? "day" : "days"} on record.`);
  const g = week(0, 6, "glucose.avg"); if (g != null) out.push(`Average glucose this week: ${Math.round(g)} mg/dL.`);
  return out.length ? out : ["Logged. Every check-in makes the patterns sharper."];
}
