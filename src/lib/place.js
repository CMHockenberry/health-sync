// Where you are on a given day, so weather and time zones can follow you when you travel.
// A day's `place` is { lat, lon, tz } — coordinates are rounded to ~1 km before they are stored.
export const roundCoord = (v) => Math.round(Number(v) * 100) / 100;

export function localTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
}

// "YYYY-MM-DD" for `now` in an IANA time zone (falls back to the machine's zone if tz is missing/invalid)
export function dateInTz(tz, now = new Date()) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(now); }
  catch { return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(now); }
}

// Place for `date`: that day's own place, else the most recent EARLIER day that had one, else the fallback.
// Carrying forward is right when you're away from the app for a day or two — you're most likely where you were.
export function placeFor(daysByDate, date, fallback = {}) {
  const own = daysByDate[date]?.place || {};
  let carried = null;
  if (own.lat == null) {
    for (const [d, day] of Object.entries(daysByDate)) {
      const p = day?.place;
      if (d < date && p && p.lat != null && (!carried || d > carried.d)) carried = { d, p };
    }
  }
  // If today's time zone differs from the carried place's, you've moved somewhere unknown: don't pretend
  // the old coordinates apply (weather for that day is skipped rather than wrong).
  const moved = !!(own.tz && carried?.p.tz && own.tz !== carried.p.tz);
  if (moved) return { lat: null, lon: null, tz: own.tz, source: "moved-unknown" };
  const lat = own.lat ?? carried?.p.lat ?? fallback.lat ?? null, lon = own.lon ?? carried?.p.lon ?? fallback.lon ?? null;
  const tz = own.tz ?? carried?.p.tz ?? fallback.tz ?? null;
  const source = own.lat != null ? "day" : carried ? "carried" : lat != null ? "default" : (own.tz ? "day" : "none");
  return { lat, lon, tz, source };
}
