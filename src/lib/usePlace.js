// Records roughly where you are (about 1 km precision) and your time zone on today's record,
// so the server can fetch weather for the right place and cut days at the right hour when you travel.
// Location is optional: with it switched off (or permission refused) only the time zone is saved.
import { useEffect, useRef } from "react";
import { dateStr } from "./model.js";
import { roundCoord, localTimeZone } from "./place.js";

const LS_ON = "hl2:recordLocation", LS_LAST = "hl2:lastPlace";
export const locationEnabled = () => { try { return localStorage.getItem(LS_ON) !== "off"; } catch { return true; } };
export const setLocationEnabled = (on) => { try { localStorage.setItem(LS_ON, on ? "on" : "off"); } catch { /* ignore */ } };

export function usePlace(loaded, days, edit) {
  const daysRef = useRef(days); daysRef.current = days;
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const record = async () => {
      const date = dateStr(), tz = localTimeZone(); if (!tz) return;
      const existing = daysRef.current[date]?.place || {};
      let last = null; try { last = JSON.parse(localStorage.getItem(LS_LAST) || "null"); } catch { /* ignore */ }
      const fresh = last && last.date === date && last.tz === tz && Date.now() - last.at < 3 * 3600 * 1000;
      if (fresh && existing.tz === tz) return; // already recorded within the last 3 hours
      let place = { tz };
      if (locationEnabled() && navigator.geolocation) {
        try {
          const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 8000, maximumAge: 30 * 60 * 1000, enableHighAccuracy: false }));
          place = { lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude), tz };
        } catch { /* refused or unavailable: keep time zone only */ }
      }
      if (cancelled) return;
      if (place.lat == null && existing.lat != null && existing.tz === tz) return; // don't downgrade an existing fix
      try { localStorage.setItem(LS_LAST, JSON.stringify({ date, tz, at: Date.now() })); } catch { /* ignore */ }
      edit(date, { merge: { place } });
    };
    record();
    const onVis = () => { if (document.visibilityState === "visible") record(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); };
  }, [loaded, edit]);
}
